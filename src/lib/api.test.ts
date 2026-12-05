import { beforeEach, describe, expect, it } from 'vitest';
import {
  deleteSemester,
  deleteUserAccount,
  getCurrentUser,
  getScenarios,
  getSemesters,
  getTargets,
  loadDemoData,
  loginUser,
  logoutUser,
  registerUser,
  saveCourse,
  saveScenario,
  saveSemester,
  saveTarget,
} from './api';
import { cgpa } from './grading';

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

describe('Data Access API Layer (localStorage + Web Crypto)', () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
  });

  it('registers user with salted PBKDF2 hash (no plain text stored) and verifies login', async () => {
    const user = await registerUser({
      fullName: 'Adaeze Nwosu',
      email: 'adaeze@uni.edu.ng',
      password: 'SecretPassword123',
    });

    expect(user.email).toBe('adaeze@uni.edu.ng');
    expect((await getCurrentUser())?.id).toBe(user.id);

    const rawUsers = globalThis.localStorage.getItem('cgpa_app_users_v1') ?? '';
    expect(rawUsers).not.toContain('SecretPassword123');

    await logoutUser();
    expect(await getCurrentUser()).toBeNull();

    await expect(
      loginUser({ email: 'adaeze@uni.edu.ng', password: 'WrongPassword' }),
    ).rejects.toThrow(/Invalid email or password/);

    const loggedIn = await loginUser({
      email: 'adaeze@uni.edu.ng',
      password: 'SecretPassword123',
    });
    expect(loggedIn.id).toBe(user.id);
  });

  it('prevents duplicate session + term per user and isolates data between users', async () => {
    const userA = await registerUser({
      fullName: 'Student A',
      email: 'a@uni.edu.ng',
      password: 'passwordA',
    });
    await saveSemester({
      userId: userA.id,
      session: '2024/2025',
      level: '100L',
      term: '1st',
    });

    await expect(
      saveSemester({
        userId: userA.id,
        session: '2024/2025',
        level: '100L',
        term: '1st',
      }),
    ).rejects.toThrow(/already exists/);

    const userB = await registerUser({
      fullName: 'Student B',
      email: 'b@uni.edu.ng',
      password: 'passwordB',
    });
    // Same session + term IS allowed for a different user
    const semB = await saveSemester({
      userId: userB.id,
      session: '2024/2025',
      level: '100L',
      term: '1st',
    });

    expect((await getSemesters(userA.id)).length).toBe(1);
    expect((await getSemesters(userB.id)).length).toBe(1);
    expect((await getSemesters(userB.id))[0].id).toBe(semB.id);
  });

  it('supports carry-over courses across semesters and cascades deletes cleanly', async () => {
    const user = await registerUser({
      fullName: 'Tunde Bakare',
      email: 'tunde@uni.edu.ng',
      password: 'password123',
    });

    const sem1 = await saveSemester({
      userId: user.id,
      session: '2023/2024',
      level: '100L',
      term: '1st',
    });
    const sem2 = await saveSemester({
      userId: user.id,
      session: '2024/2025',
      level: '200L',
      term: '1st',
    });

    await saveCourse(user.id, {
      semesterId: sem1.id,
      courseCode: 'MTH 101',
      courseTitle: 'Elementary Math I',
      creditUnit: 3,
      grade: 'F',
    });
    await saveCourse(user.id, {
      semesterId: sem2.id,
      courseCode: 'MTH 101',
      courseTitle: 'Elementary Math I (Retake)',
      creditUnit: 3,
      grade: 'A',
    });

    const sems = await getSemesters(user.id);
    expect(sems).toHaveLength(2);
    // (0 + 15) / (3 + 3) = 2.50
    expect(cgpa(sems)).toBe(2.5);

    // Deleting semester 1 deletes its course too
    await deleteSemester(user.id, sem1.id);
    const afterSemDelete = await getSemesters(user.id);
    expect(afterSemDelete).toHaveLength(1);
    expect(cgpa(afterSemDelete)).toBe(5);

    // Save scenario and target, then verify user cascade delete removes everything
    await saveScenario({
      userId: user.id,
      label: 'Test scenario',
      remainingUnits: 20,
      assumedGpa: 4.0,
      currentQp: 15,
      currentUnits: 3,
    });
    await saveTarget({
      userId: user.id,
      targetClass: 'First Class',
      targetCgpa: 4.5,
      remainingUnits: 20,
      currentQp: 15,
      currentUnits: 3,
    });

    await deleteUserAccount(user.id);
    expect(await getSemesters(user.id)).toEqual([]);
    expect(await getScenarios(user.id)).toEqual([]);
    expect(await getTargets(user.id)).toEqual([]);
    expect(await getCurrentUser()).toBeNull();
  });

  it('loads 4-semester Nigerian university demo data', async () => {
    const user = await registerUser({
      fullName: 'Demo User',
      email: 'demo@uni.edu.ng',
      password: 'password123',
    });
    const demoSems = await loadDemoData(user.id);
    expect(demoSems).toHaveLength(4);
    expect(demoSems.every((s) => s.courses.length > 0)).toBe(true);
  });
});
