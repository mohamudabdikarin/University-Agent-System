import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '@/lib/api';

// ─── Types ───────────────────────────────────────────────────────
export interface Commission {
  _id: string;
  amount: number;
  currency: string;
  status: 'pending' | 'paid' | 'cancelled';
  mainAgentId: {
    _id: string;
    contactPersonName: string;
    companyName?: string;
    tier: string;
    email: string;
    bankDetails?: {
      accountName: string;
      bankName: string;
      accountNumber: string;
      swiftCode?: string;
    };
  };
  applicationId: {
    _id: string;
    referenceNumber: string;
    student: { fullName: string };
    programName?: string;
  };
  calculationSnap: {
    tier: string;
    rate: number;
    baseFeeUSD: number;
    enrolledAt: string;
  };
  paidAt?: string;
  paidBy?: { email: string };
  paymentProofUrl?: string;
  createdAt: string;
}

interface CommissionState {
  commissions: Commission[];
  pendingTotal: number;
  pendingCount: number;
  paidTotal: number;
  statusFilter: 'pending' | 'paid';
  loading: boolean;
  error: string | null;
}

const initialState: CommissionState = {
  commissions: [],
  pendingTotal: 0,
  pendingCount: 0,
  paidTotal: 0,
  statusFilter: 'pending',
  loading: false,
  error: null,
};

// ─── Thunks ──────────────────────────────────────────────────────
export const fetchCommissions = createAsyncThunk(
  'commissions/fetchAll',
  async (status: 'pending' | 'paid' = 'pending', { rejectWithValue }) => {
    try {
      const { data } = await api.get(`/commissions?status=${status}`);
      return { data: data.data as Commission[], status };
    } catch (err: any) {
      return rejectWithValue(err.response?.data?.message || 'Failed to fetch commissions');
    }
  }
);

export const markCommissionPaid = createAsyncThunk(
  'commissions/markPaid',
  async (
    {
      id,
      formData,
    }: { id: string; formData: FormData },
    { rejectWithValue }
  ) => {
    try {
      const { data } = await api.post(`/commissions/${id}/pay`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return data.data as Commission;
    } catch (err: any) {
      return rejectWithValue(err.response?.data?.message || 'Payment failed');
    }
  }
);

// ─── Slice ───────────────────────────────────────────────────────
const commissionSlice = createSlice({
  name: 'commissions',
  initialState,
  reducers: {
    setStatusFilter(state, action: { payload: 'pending' | 'paid' }) {
      state.statusFilter = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchCommissions.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchCommissions.fulfilled, (state, action) => {
        state.loading = false;
        state.commissions = action.payload.data;

        if (action.payload.status === 'pending') {
          state.pendingTotal = action.payload.data.reduce((sum, c) => sum + c.amount, 0);
          state.pendingCount = action.payload.data.length;
        } else {
          state.paidTotal = action.payload.data.reduce((sum, c) => sum + c.amount, 0);
        }
      })
      .addCase(fetchCommissions.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })
      .addCase(markCommissionPaid.fulfilled, (state, action) => {
        const idx = state.commissions.findIndex((c) => c._id === action.payload._id);
        if (idx >= 0) {
          state.commissions.splice(idx, 1);
          state.pendingCount = Math.max(0, state.pendingCount - 1);
          state.pendingTotal = Math.max(0, state.pendingTotal - action.payload.amount);
        }
      });
  },
});

export const { setStatusFilter } = commissionSlice.actions;
export default commissionSlice.reducer;
