import { configureStore, combineReducers } from "@reduxjs/toolkit";
import { persistStore, persistReducer, createMigrate } from "redux-persist";
import storage from "redux-persist/lib/storage/session"; // ✅ sessionStorage
import authReducer from "./authSlice";

const persistConfig = {
  key: "root",
  version: 1,
  migrate: createMigrate({
    1: (state) => {
      const saved = state as typeof state & { auth?: { sessionId?: string } };
      if (!saved?.auth) return state;
      const { sessionId: _oldToken, ...auth } = saved.auth;
      return { ...saved, auth };
    },
  }),
  storage, // ✅ Uses sessionStorage
  whitelist: ["auth"], // Only persist auth slice
};

const rootReducer = combineReducers({
  auth: authReducer,
});

const persistedReducer = persistReducer(persistConfig, rootReducer);

export const store = configureStore({
  reducer: persistedReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: ["persist/PERSIST", "persist/REHYDRATE"],
      },
    }),
});

export const persistor = persistStore(store);

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
