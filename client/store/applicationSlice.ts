import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import api from '@/lib/api';

// ─── Types ───────────────────────────────────────────────────────
export interface Application {
  _id: string;
  referenceNumber: string;
  status: 'submitted' | 'review' | 'offer' | 'enrolled' | 'rejected';
  student: {
    fullName: string;
    passportNumber: string;
    nationality: string;
    dateOfBirth?: string;
    phone?: string;
    email?: string;
  };
  programName?: string;
  programCode?: string;
  intakeSemester?: string;
  intakeDate?: string;
  mainAgentId?: { _id: string; contactPersonName: string; companyName?: string; tier?: string };
  subAgentId?: { _id: string; fullName: string };
  transcriptUrls?: string[];
  statusHistory?: {
    status: string;
    changedBy?: { email: string };
    changedAt: string;
    notes?: string;
  }[];
  createdAt: string;
  updatedAt: string;
}

interface WizardState {
  currentStep: number;
  studentData: Partial<Application['student']> | null;
  transcripts: { name: string; size: number }[];
}

interface ApplicationState {
  applications: Application[];
  selectedApplication: Application | null;
  loading: boolean;
  error: string | null;
  wizard: WizardState;
  filters: { search: string; status: string };
}

const initialState: ApplicationState = {
  applications: [],
  selectedApplication: null,
  loading: false,
  error: null,
  wizard: { currentStep: 0, studentData: null, transcripts: [] },
  filters: { search: '', status: '' },
};

// ─── Thunks ──────────────────────────────────────────────────────
export const fetchApplications = createAsyncThunk(
  'applications/fetchAll',
  async (params: Record<string, string> = {}, { rejectWithValue }) => {
    try {
      const query = new URLSearchParams(params).toString();
      const { data } = await api.get(`/applications?${query}`);
      return data.data as Application[];
    } catch (err: any) {
      return rejectWithValue(err.response?.data?.message || 'Failed to fetch applications');
    }
  }
);

export const fetchApplicationById = createAsyncThunk(
  'applications/fetchById',
  async (id: string, { rejectWithValue }) => {
    try {
      const { data } = await api.get(`/applications/${id}`);
      return data.data as Application;
    } catch (err: any) {
      return rejectWithValue(err.response?.data?.message || 'Failed to fetch application');
    }
  }
);

// ─── Slice ───────────────────────────────────────────────────────
const applicationSlice = createSlice({
  name: 'applications',
  initialState,
  reducers: {
    setAppFilters(state, action: PayloadAction<Partial<ApplicationState['filters']>>) {
      state.filters = { ...state.filters, ...action.payload };
    },
    clearSelectedApplication(state) {
      state.selectedApplication = null;
    },
    setWizardStep(state, action: PayloadAction<number>) {
      state.wizard.currentStep = action.payload;
    },
    setWizardStudentData(state, action: PayloadAction<Partial<Application['student']>>) {
      state.wizard.studentData = action.payload;
    },
    resetWizard(state) {
      state.wizard = initialState.wizard;
    },
    updateApplicationStatus(
      state,
      action: PayloadAction<{ id: string; status: Application['status']; history?: Application['statusHistory'] }>
    ) {
      const app = state.applications.find((a) => a._id === action.payload.id);
      if (app) app.status = action.payload.status;
      if (state.selectedApplication?._id === action.payload.id) {
        state.selectedApplication.status = action.payload.status;
        if (action.payload.history) {
          state.selectedApplication.statusHistory = action.payload.history;
        }
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchApplications.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchApplications.fulfilled, (state, action) => {
        state.loading = false;
        state.applications = action.payload;
      })
      .addCase(fetchApplications.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })
      .addCase(fetchApplicationById.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchApplicationById.fulfilled, (state, action) => {
        state.loading = false;
        state.selectedApplication = action.payload;
      })
      .addCase(fetchApplicationById.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });
  },
});

export const {
  setAppFilters,
  clearSelectedApplication,
  setWizardStep,
  setWizardStudentData,
  resetWizard,
  updateApplicationStatus,
} = applicationSlice.actions;

export default applicationSlice.reducer;
