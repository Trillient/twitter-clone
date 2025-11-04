import React, { createContext, useContext, useState, ReactNode } from 'react';

interface ProfileSheetContextType {
  showProfileSheet: boolean;
  setShowProfileSheet: (show: boolean) => void;
}

const ProfileSheetContext = createContext<ProfileSheetContextType | undefined>(undefined);

export function ProfileSheetProvider({ children }: { children: ReactNode }) {
  const [showProfileSheet, setShowProfileSheet] = useState(false);

  return (
    <ProfileSheetContext.Provider value={{ showProfileSheet, setShowProfileSheet }}>
      {children}
    </ProfileSheetContext.Provider>
  );
}

export function useProfileSheet() {
  const context = useContext(ProfileSheetContext);
  if (context === undefined) {
    throw new Error('useProfileSheet must be used within a ProfileSheetProvider');
  }
  return context;
}

