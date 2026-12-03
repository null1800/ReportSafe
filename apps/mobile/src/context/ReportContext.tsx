import React, { createContext, useContext, useState, useEffect } from 'react';
import type { ReportCategory, ReportReceipt } from '@reportsafe/api-client';
import type { ProcessedPhoto } from '../components/PhotoAttachment';
import type { DetectedLocation } from '../lib/location';

export interface ReportDraft {
  category?: ReportCategory;
  description: string;
  areaCode: string;
  exactLocation?: { latitude: number; longitude: number; accuracyMeters?: number; capturedAt?: string };
  detectedLocation?: DetectedLocation;
  locationPermission?: 'granted' | 'declined' | 'denied' | 'services-disabled';
  locationSource?: 'gps' | 'manual';
  locationLabel?: string;
  photos: ProcessedPhoto[];
  latitude?: number;
  longitude?: number;
}

interface ReportContextType {
  draft: ReportDraft;
  updateDraft: (updates: Partial<ReportDraft>) => void;
  resetDraft: () => void;
  isSubmitting: boolean;
  setIsSubmitting: (submitting: boolean) => void;
  submittedReceipt: ReportReceipt | null;
  setSubmittedReceipt: (receipt: ReportReceipt | null) => void;
}

const defaultDraft: ReportDraft = {
  category: undefined,
  description: '',
  areaCode: '',
  photos: [],
};

const ReportContext = createContext<ReportContextType | undefined>(undefined);

export const ReportProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [draft, setDraft] = useState<ReportDraft>({ ...defaultDraft });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedReceipt, setSubmittedReceipt] = useState<ReportReceipt | null>(null);

  const updateDraft = (updates: Partial<ReportDraft>) => {
    setDraft((prev) => {
      const next = { ...prev, ...updates };
      return next;
    });
  };

  const resetDraft = () => {
    setDraft({ ...defaultDraft });
  };

  return (
    <ReportContext.Provider
      value={{
        draft,
        updateDraft,
        resetDraft,
        isSubmitting,
        setIsSubmitting,
        submittedReceipt,
        setSubmittedReceipt,
      }}
    >
      {children}
    </ReportContext.Provider>
  );
};

export const useReportContext = () => {
  const context = useContext(ReportContext);
  if (!context) {
    throw new Error('useReportContext must be used within a ReportProvider');
  }
  return context;
};
