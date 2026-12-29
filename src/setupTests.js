// jest-dom adds custom jest matchers for asserting on DOM nodes.
// allows you to do things like:
// expect(element).toHaveTextContent(/react/i)
// learn more: https://github.com/testing-library/jest-dom
import '@testing-library/jest-dom';

// Mock indexedDB and idb's openDB for Node.js test environment
if (typeof indexedDB === 'undefined') {
	global.indexedDB = {
		open: vi.fn(),
		deleteDatabase: vi.fn(),
		cmp: vi.fn(),
	};
}

// Mock idb's openDB to return a fake db object
vi.mock('idb', () => {
	const fakeDB = {
		put: vi.fn(),
		get: vi.fn(),
		delete: vi.fn(),
		clear: vi.fn(),
		getAllKeys: vi.fn(),
	};
	return {
		openDB: vi.fn(() => Promise.resolve(fakeDB)),
	};
});

// Mock Firebase
vi.mock('firebase/app', () => ({
	initializeApp: vi.fn(() => ({})),
	getApps: vi.fn(() => []),
}));

vi.mock('firebase/database', () => ({
	getDatabase: vi.fn(() => ({})),
	ref: vi.fn(() => ({})),
	set: vi.fn(() => Promise.resolve()),
	get: vi.fn(() => Promise.resolve({ val: () => null })),
	onValue: vi.fn(() => vi.fn()),
	off: vi.fn(),
	remove: vi.fn(() => Promise.resolve()),
	serverTimestamp: vi.fn(() => ({ '.sv': 'timestamp' })),
	runTransaction: vi.fn(() => Promise.resolve({ committed: true, snapshot: { val: () => null } })),
	update: vi.fn(() => Promise.resolve()),
}));

vi.mock('firebase/auth', () => ({
	getAuth: vi.fn(() => ({})),
	signInAnonymously: vi.fn(() => Promise.resolve({ user: { uid: 'test-uid' } })),
}));

// Mock HTMLMediaElement for audio tests
Object.defineProperty(window.HTMLMediaElement.prototype, 'pause', {
	writable: true,
	value: vi.fn(),
});

Object.defineProperty(window.HTMLMediaElement.prototype, 'play', {
	writable: true,
	value: vi.fn(() => Promise.resolve()),
});
