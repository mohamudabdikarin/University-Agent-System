import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import api from '@/lib/api';

// ─── Types ───────────────────────────────────────────────────────
export interface MainAgent {
  _id: string;
  contactPersonName: string;
  companyName?: string;
  agentVariant: 'individual' | 'company';
  tier: 'bronze' | 'silver' | 'gold';
  commissionRate: number;
  country: string;
  city?: string;
  phone?: string;
  email: string;
  status: 'pendingApproval' | 'active' | 'suspended' | 'terminated';
  mouExpiryDate?: string;
  mouDaysRemaining?: number;
  createdAt: string;
}

export interface SubAgent {
  _id: string;
  fullName: string;
  email: string;
  phone?: string;
  country: string;
  status: 'pendingApproval' | 'active' | 'suspended' | 'rejected';
  mainAgentId: string;
  createdAt: string;
}

interface Pagination {
  page: number;
  pages: number;
  total: number;
}

interface AgentState {
  mainAgents: MainAgent[];
  subAgents: SubAgent[];
  selectedAgent: MainAgent | null;
  pagination: Pagination;
  loading: boolean;
  error: string | null;
  filters: {
    search: string;
    status: string;
    tier: string;
    country: string;
  };
}

const initialState: AgentState = {
  mainAgents: [],
  subAgents: [],
  selectedAgent: null,
  pagination: { page: 1, pages: 1, total: 0 },
  loading: false,
  error: null,
  filters: { search: '', status: '', tier: '', country: '' },
};

// ─── Thunks ──────────────────────────────────────────────────────
export const fetchMainAgents = createAsyncThunk(
  'agents/fetchMainAgents',
  async (params: Record<string, string> = {}, { rejectWithValue }) => {
    try {
      const query = new URLSearchParams(params).toString();
      const { data } = await api.get(`/agents/main?${query}`);
      return data;
    } catch (err: any) {
      return rejectWithValue(err.response?.data?.message || 'Failed to fetch agents');
    }
  }
);

export const fetchMainAgentById = createAsyncThunk(
  'agents/fetchMainAgentById',
  async (id: string, { rejectWithValue }) => {
    try {
      const { data } = await api.get(`/agents/main/${id}`);
      return data.data;
    } catch (err: any) {
      return rejectWithValue(err.response?.data?.message || 'Failed to fetch agent');
    }
  }
);

export const fetchSubAgents = createAsyncThunk(
  'agents/fetchSubAgents',
  async (params: Record<string, string> = {}, { rejectWithValue }) => {
    try {
      const query = new URLSearchParams(params).toString();
      const { data } = await api.get(`/agents/sub?${query}`);
      return data.data;
    } catch (err: any) {
      return rejectWithValue(err.response?.data?.message || 'Failed to fetch sub-agents');
    }
  }
);

// ─── Slice ───────────────────────────────────────────────────────
const agentSlice = createSlice({
  name: 'agents',
  initialState,
  reducers: {
    setFilters(state, action: PayloadAction<Partial<AgentState['filters']>>) {
      state.filters = { ...state.filters, ...action.payload };
    },
    clearSelectedAgent(state) {
      state.selectedAgent = null;
    },
    updateAgentStatus(
      state,
      action: PayloadAction<{ id: string; status: MainAgent['status'] }>
    ) {
      const agent = state.mainAgents.find((a) => a._id === action.payload.id);
      if (agent) agent.status = action.payload.status;
      if (state.selectedAgent?._id === action.payload.id) {
        state.selectedAgent.status = action.payload.status;
      }
    },
  },
  extraReducers: (builder) => {
    // fetchMainAgents
    builder
      .addCase(fetchMainAgents.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchMainAgents.fulfilled, (state, action) => {
        state.loading = false;
        state.mainAgents = action.payload.data;
        state.pagination = action.payload.pagination ?? state.pagination;
      })
      .addCase(fetchMainAgents.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });

    // fetchMainAgentById
    builder
      .addCase(fetchMainAgentById.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchMainAgentById.fulfilled, (state, action) => {
        state.loading = false;
        state.selectedAgent = action.payload;
      })
      .addCase(fetchMainAgentById.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      });

    // fetchSubAgents
    builder
      .addCase(fetchSubAgents.fulfilled, (state, action) => {
        state.subAgents = action.payload;
      });
  },
});

export const { setFilters, clearSelectedAgent, updateAgentStatus } = agentSlice.actions;
export default agentSlice.reducer;
