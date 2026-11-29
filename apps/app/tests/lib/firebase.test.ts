// Copyright (c) 2026 Rally. All rights reserved.
// AI contribution: 50% or more AI-generated

/* eslint-disable @typescript-eslint/no-require-imports */

jest.mock("firebase/app", () => ({
  getApp: jest.fn(() => "existing-firebase-app"),
  getApps: jest.fn(() => []),
  initializeApp: jest.fn(() => "firebase-app"),
}));
jest.mock("firebase/auth", () => ({
  getAuth: jest.fn(() => "firebase-auth"),
  getReactNativePersistence: jest.fn(() => "rn-persistence"),
  initializeAuth: jest.fn(() => "firebase-native-auth"),
}));
jest.mock("@react-native-async-storage/async-storage", () => ({
  __esModule: true,
  default: "async-storage",
}));

const setPlatform = (platform: "ios" | "android" | "web") => {
  const { Platform } = require("react-native");

  Object.defineProperty(Platform, "OS", {
    configurable: true,
    value: platform,
  });
};

beforeEach(() => {
  jest.resetModules();
  jest.clearAllMocks();
});

it("connects to Firebase and exports its auth service", () => {
  setPlatform("web");

  const { auth } = require("@/lib/firebase");
  const { getApp, getApps, initializeApp } = require("firebase/app");
  const {
    getAuth,
    getReactNativePersistence,
    initializeAuth,
  } = require("firebase/auth");

  expect(getApps).toHaveBeenCalled();
  expect(initializeApp).toHaveBeenCalledWith(
    expect.objectContaining({
      apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
      projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
    }),
  );
  expect(getApp).not.toHaveBeenCalled();
  expect(getAuth).toHaveBeenCalledWith("firebase-app");
  expect(getReactNativePersistence).not.toHaveBeenCalled();
  expect(initializeAuth).not.toHaveBeenCalled();
  expect(auth).toBe("firebase-auth");
});

it.each(["ios", "android"] as const)(
  "uses persistent AsyncStorage auth on %s",
  (platform) => {
    setPlatform(platform);

    const { auth } = require("@/lib/firebase");
    const AsyncStorage =
      require("@react-native-async-storage/async-storage").default;
    const {
      getAuth,
      getReactNativePersistence,
      initializeAuth,
    } = require("firebase/auth");

    expect(getReactNativePersistence).toHaveBeenCalledWith(AsyncStorage);
    expect(initializeAuth).toHaveBeenCalledWith("firebase-app", {
      persistence: "rn-persistence",
    });
    expect(getAuth).not.toHaveBeenCalled();
    expect(auth).toBe("firebase-native-auth");
  },
);

it("reuses the existing Firebase app", () => {
  setPlatform("web");

  const { getApp, getApps, initializeApp } = require("firebase/app");
  getApps.mockReturnValue(["existing-firebase-app"]);

  const { auth } = require("@/lib/firebase");
  const { getAuth } = require("firebase/auth");

  expect(getApp).toHaveBeenCalled();
  expect(initializeApp).not.toHaveBeenCalled();
  expect(getAuth).toHaveBeenCalledWith("existing-firebase-app");
  expect(auth).toBe("firebase-auth");
});

it("reuses native auth when it was already initialized", () => {
  setPlatform("ios");

  const { initializeAuth } = require("firebase/auth");
  initializeAuth.mockImplementationOnce(() => {
    throw Object.assign(new Error("Already initialized"), {
      code: "auth/already-initialized",
    });
  });

  const { auth } = require("@/lib/firebase");
  const { getAuth } = require("firebase/auth");

  expect(initializeAuth).toHaveBeenCalled();
  expect(getAuth).toHaveBeenCalledWith("firebase-app");
  expect(auth).toBe("firebase-auth");
});

it("rethrows native auth initialization errors other than already-initialized", () => {
  setPlatform("android");

  const initializationError = new Error("Persistence initialization failed");
  const { initializeAuth } = require("firebase/auth");
  initializeAuth.mockImplementationOnce(() => {
    throw initializationError;
  });

  expect(() => require("@/lib/firebase")).toThrow(initializationError);
});
