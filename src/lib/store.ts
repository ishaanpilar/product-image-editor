"use client";
import { create } from "zustand";
import {
  Adjustments,
  defaultAdjustments,
  defaultPostProcess,
  defaultStraighten,
  ImageJob,
  JobStatus,
  PostProcess,
  StraightenState,
} from "./types";

interface State {
  jobs: ImageJob[];
  selectedId: string | null;
  adjustments: Adjustments;

  addFiles: (files: File[]) => void;
  removeJob: (id: string) => void;
  selectJob: (id: string | null) => void;
  updateJob: (id: string, patch: Partial<ImageJob>) => void;
  setStatus: (id: string, status: JobStatus, error?: string) => void;
  setStraighten: (id: string, patch: Partial<StraightenState>) => void;
  setPostProcess: (id: string, patch: Partial<PostProcess>) => void;
  resetPostProcess: (id: string) => void;
  setAdjustment: <K extends keyof Adjustments>(key: K, value: Adjustments[K]) => void;
  resetAdjustments: () => void;
}

const id = () => Math.random().toString(36).slice(2, 10);

export const useStore = create<State>((set) => ({
  jobs: [],
  selectedId: null,
  adjustments: { ...defaultAdjustments },

  addFiles: (files) =>
    set((s) => {
      const newJobs: ImageJob[] = files.map((file) => ({
        id: id(),
        file,
        name: file.name,
        status: "queued",
        straighten: { ...defaultStraighten },
        postProcess: { ...defaultPostProcess },
      }));
      const next = [...s.jobs, ...newJobs];
      // Always select the first newly added file so it's immediately visible.
      return { jobs: next, selectedId: newJobs[0]?.id ?? s.selectedId ?? null };
    }),

  removeJob: (jobId) =>
    set((s) => {
      const jobs = s.jobs.filter((j) => j.id !== jobId);
      const selectedId = s.selectedId === jobId ? jobs[0]?.id ?? null : s.selectedId;
      return { jobs, selectedId };
    }),

  selectJob: (id) => set({ selectedId: id }),

  updateJob: (jobId, patch) =>
    set((s) => ({
      jobs: s.jobs.map((j) => (j.id === jobId ? { ...j, ...patch } : j)),
    })),

  setStatus: (jobId, status, error) =>
    set((s) => ({
      jobs: s.jobs.map((j) => (j.id === jobId ? { ...j, status, error } : j)),
    })),

  setStraighten: (jobId, patch) =>
    set((s) => ({
      jobs: s.jobs.map((j) =>
        j.id === jobId ? { ...j, straighten: { ...j.straighten, ...patch } } : j
      ),
    })),

  setPostProcess: (jobId, patch) =>
    set((s) => ({
      jobs: s.jobs.map((j) =>
        j.id === jobId ? { ...j, postProcess: { ...j.postProcess, ...patch } } : j
      ),
    })),

  resetPostProcess: (jobId) =>
    set((s) => ({
      jobs: s.jobs.map((j) =>
        j.id === jobId ? { ...j, postProcess: { ...defaultPostProcess } } : j
      ),
    })),

  setAdjustment: (key, value) =>
    set((s) => ({ adjustments: { ...s.adjustments, [key]: value } })),

  resetAdjustments: () => set({ adjustments: { ...defaultAdjustments } }),
}));

export const getJob = (id: string) => useStore.getState().jobs.find((j) => j.id === id);
