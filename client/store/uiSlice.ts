import { createSlice, PayloadAction } from '@reduxjs/toolkit';

interface UIState {
  locale: 'en' | 'zh-CN';
  sidebarOpen: boolean;
  activeModal: string | null;
  toastQueue: { id: string; message: string; type: 'success' | 'error' | 'info' }[];
  theme: 'light' | 'dark';
}

const initialState: UIState = {
  locale: 'en',
  sidebarOpen: false,
  activeModal: null,
  toastQueue: [],
  theme: 'light',
};

const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    setLocale(state, action: PayloadAction<'en' | 'zh-CN'>) {
      state.locale = action.payload;
    },
    toggleSidebar(state) {
      state.sidebarOpen = !state.sidebarOpen;
    },
    setSidebarOpen(state, action: PayloadAction<boolean>) {
      state.sidebarOpen = action.payload;
    },
    openModal(state, action: PayloadAction<string>) {
      state.activeModal = action.payload;
    },
    closeModal(state) {
      state.activeModal = null;
    },
    toggleTheme(state) {
      state.theme = state.theme === 'light' ? 'dark' : 'light';
    },
  },
});

export const { setLocale, toggleSidebar, setSidebarOpen, openModal, closeModal, toggleTheme } =
  uiSlice.actions;
export default uiSlice.reducer;
