import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import api, { setAccessToken } from '@/lib/api';

export interface User {
  _id: string;
  email: string;
  role: 'superAdmin' | 'universityAdmin' | 'financeStaff' | 'mainAgent' | 'subAgent';
  mainAgentRef?: string;
  subAgentRef?: string;
  mustChangePassword?: boolean;
  preferredLanguage?: 'en' | 'zh-CN';
}

interface AuthState {
  user: User | null;
  accessToken: string | null;
  isLoading: boolean;
  isInitialized: boolean;
  error: string | null;
}

type PreferredLanguage = User['preferredLanguage'];

const initialState: AuthState = {
  user: null,
  accessToken: null,
  isLoading: false,
  isInitialized: false,
  error: null,
};

export const login = createAsyncThunk(
  'auth/login',
  async (credentials: { email: string; password: string }, { rejectWithValue }) => {
    try {
      const { data } = await api.post('/auth/login', credentials);
      setAccessToken(data.data.accessToken);
      return data.data;
    } catch (err: any) {
      return rejectWithValue(err.response?.data?.message || 'Login failed');
    }
  }
);

export const logout = createAsyncThunk('auth/logout', async (_, { rejectWithValue }) => {
  try {
    await api.post('/auth/logout');
    setAccessToken(null);
  } catch (err: any) {
    return rejectWithValue(err.response?.data?.message || 'Logout failed');
  }
});

export const getMe = createAsyncThunk('auth/getMe', async (_, { rejectWithValue }) => {
  try {
    const { data } = await api.get('/auth/me');
    return data.data;
  } catch (err: any) {
    return rejectWithValue(err.response?.data?.message || 'Failed to fetch user');
  }
});

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setToken(state, action: PayloadAction<string>) {
      state.accessToken = action.payload;
      setAccessToken(action.payload);
    },
    clearAuth(state) {
      state.user = null;
      state.accessToken = null;
      setAccessToken(null);
    },
    setInitialized(state) {
      state.isInitialized = true;
    },
    setPreferredLanguage(state, action: PayloadAction<PreferredLanguage>) {
      if (state.user) {
        state.user.preferredLanguage = action.payload;
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(login.pending, (state) => {
        state.isLoading = true;
        state.error = null;
      })
      .addCase(login.fulfilled, (state, action) => {
        state.isLoading = false;
        state.user = action.payload.user;
        state.accessToken = action.payload.accessToken;
      })
      .addCase(login.rejected, (state, action) => {
        state.isLoading = false;
        state.error = action.payload as string;
      })
      .addCase(logout.fulfilled, (state) => {
        state.user = null;
        state.accessToken = null;
      })
      .addCase(getMe.fulfilled, (state, action) => {
        state.user = action.payload;
        state.isInitialized = true;
      })
      .addCase(getMe.rejected, (state) => {
        state.user = null;
        state.isInitialized = true;
      });
  },
});

export const { setToken, clearAuth, setInitialized, setPreferredLanguage } = authSlice.actions;
export default authSlice.reducer;
