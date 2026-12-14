import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import {
  Settings as SettingsIcon,
  Download,
  Upload,
  Trash2,
  RefreshCw,
  Sparkles,
  BookOpen,
  ExternalLink,
  AlertCircle,
  CheckCircle2,
  Cloud,
  CloudOff,
} from 'lucide-react';
import { useStore } from '../store/useStore';
import { useAuth } from '../hooks/useAuth';
import { Modal } from '../components/ui/Modal';
import { loadReferenceData } from '../lib/loadData';
import { SkinType, SkinReactivity } from '../types';
import type { ReproductiveSelection } from '../types';
import { CareFields, pickCareAnswers, CareAnswers } from '../components/safety/CareFields';
import { ReproductiveStatusPicker } from '../components/safety/ReproductiveStatusPicker';
import { getActiveStatuses, normalizeSelection } from '../lib/reproductivePolicy';

export const Settings: React.FC = () => {
  const navigate = useNavigate();
  const profile = useStore((state) => state.profile);
  const updateProfile = useStore((state) => state.updateProfile);
  const resetOnboarding = useStore((state) => state.resetOnboarding);
  const exportData = useStore((state) => state.exportData);
  const importData = useStore((state) => state.importData);
  const clearAllData = useStore((state) => state.clearAllData);
  const isGuest = useStore((state) => state.isGuest);
  const cloudSyncStatus = useStore((state) => state.cloudSyncStatus);
  const cloudSyncError = useStore((state) => state.cloudSyncError);
  const lastCloudSyncAt = useStore((state) => state.lastCloudSyncAt);
  const requestCloudSync = useStore((state) => state.requestCloudSync);
  const resetLocalState = useStore((state) => state.resetLocalState);
  const { user, loading, error, loginWithGoogle, logout } = useAuth();

  const [skinType, setSkinType] = useState<SkinType>(profile.skinType || 'combination');
  const [skinReactivity, setSkinReactivity] = useState<SkinReactivity>(
    profile.skinReactivity || (profile.sensitive ? 'sometimes' : 'rarely')
  );
  const [reproductiveStatus, setReproductiveStatus] = useState<ReproductiveSelection[]>(
    normalizeSelection(profile.reproductiveStatus ?? getActiveStatuses(profile))
  );
  const [isClearModalOpen, setIsClearModalOpen] = useState(false);
  const [isSampleResetModalOpen, setIsSampleResetModalOpen] = useState(false);
  const [isSignOutModalOpen, setIsSignOutModalOpen] = useState(false);
  const [importStatus, setImportStatus] = useState<{ success: boolean; message: string } | null>(null);

  const refData = loadReferenceData();
  const canLoadSampleData = isGuest && !user;

  const [care, setCare] = useState<CareAnswers>(() => pickCareAnswers(profile));

  const handleLoadSampleData = () => {
    const state = useStore.getState();
    if (state.isGuest && !state.user) state.loadSampleData();
    setIsSampleResetModalOpen(false);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile({
      skinType,
      sensitive: skinReactivity !== 'rarely',
      skinReactivity,
      reproductiveStatus,
      ...care,
    });
  };

  const handleExport = () => {
    const jsonStr = exportData();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `skincare-routine-backup-${format(new Date(), 'yyyy-MM-dd')}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      const res = importData(content);
      setImportStatus(res);
    };
    reader.readAsText(file);
  };

  const handleRetakeQuiz = () => {
    resetOnboarding();
    navigate('/quiz');
  };

  return (
    <div className="space-y-8 animate-fade-in max-w-4xl mx-auto">
      {/* Header */}
      <div className="pb-4 border-b border-cream-200">
        <span className="text-xs uppercase tracking-widest text-rose-600 font-semibold flex items-center gap-1.5">
          <SettingsIcon className="w-3.5 h-3.5" />
          <span>Preferences & Data Management</span>
        </span>
        <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-cocoa-900 mt-1">
          Settings & Profile
        </h1>
      </div>

      {/* Account */}
      <div className="card-editorial p-6 space-y-3">
        <h3 className="font-editorial text-xl font-semibold text-cocoa-900">Account</h3>
        {user ? (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-sm text-cocoa-700">Signed in as {user.email}</p>
              <button
                type="button"
                onClick={() => setIsSignOutModalOpen(true)}
                disabled={loading}
                className="btn-outline text-xs"
              >
                Sign out
              </button>
            </div>
            <div
              role={cloudSyncStatus === 'error' ? 'alert' : 'status'}
              aria-live="polite"
              className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-2xl border text-xs ${cloudSyncStatus === 'error'
                ? 'bg-rose-50 border-rose-300 text-rose-900'
                : cloudSyncStatus === 'offline'
                  ? 'bg-cream-50 border-cream-300 text-cocoa-800'
                  : cloudSyncStatus === 'synced'
                    ? 'bg-sage-50 border-sage-200 text-sage-900'
                    : 'bg-lavender-50 border-lavender-200 text-lavender-900'
                }`}
            >
              <div className="flex items-start gap-2">
                {cloudSyncStatus === 'offline' ? (
                  <CloudOff className="w-4 h-4 shrink-0 mt-0.5" />
                ) : cloudSyncStatus === 'error' ? (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                ) : cloudSyncStatus === 'synced' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <Cloud className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <div>
                  <p className="font-semibold">
                    {cloudSyncStatus === 'syncing'
                      ? 'Syncing with Cloud...'
                      : cloudSyncStatus === 'synced'
                        ? 'Synced with Cloud'
                        : cloudSyncStatus === 'offline'
                          ? 'Offline — changes will sync when reconnected'
                          : cloudSyncStatus === 'error'
                            ? 'Sync failed — your changes remain saved locally'
                            : 'Preparing cloud sync...'}
                  </p>
                  {cloudSyncStatus === 'error' && cloudSyncError && (
                    <p className="mt-1 break-words">{cloudSyncError}</p>
                  )}
                  {cloudSyncStatus === 'synced' && lastCloudSyncAt && (
                    <p className="mt-1">
                      Last synced {format(new Date(lastCloudSyncAt), 'MMM d, p')}
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={requestCloudSync}
                disabled={cloudSyncStatus === 'syncing'}
                className="btn-outline text-xs shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>
                  {cloudSyncStatus === 'error' || cloudSyncStatus === 'offline'
                    ? 'Retry Sync'
                    : 'Sync Now'}
                </span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {isGuest && (
              <p className="text-sm text-cocoa-700">
                You&apos;re exploring the demo with sample data. Sign in with Google to build and
                save your own routine. The sample data won&apos;t be carried over.
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={loginWithGoogle} disabled={loading} className="btn-outline text-xs">
                Continue with Google
              </button>
              {isGuest && (
                <button
                  type="button"
                  onClick={() => {
                    resetLocalState();
                    navigate('/welcome');
                  }}
                  className="btn-outline text-xs"
                >
                  Exit demo
                </button>
              )}
            </div>
          </div>
        )}
        {error && <p className="text-xs text-red-600">{error}</p>}
      </div>

      {/* Profile Preferences */}
      <div className="card-editorial p-6 sm:p-7 space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-cream-100">
          <div>
            <h3 className="font-editorial text-xl font-semibold text-cocoa-900">
              Skin Profile Settings
            </h3>
            <p className="text-xs text-cocoa-500">
              Update your base skin type and sensitivity preference.
            </p>
          </div>
          <button
            type="button"
            onClick={handleRetakeQuiz}
            className="btn-outline text-xs"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retake Assessment Quiz</span>
          </button>
        </div>

        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-cocoa-700 mb-1">
                Skin Type
              </label>
              <select
                value={skinType}
                onChange={(e) => setSkinType(e.target.value as SkinType)}
                className="w-full px-4 py-2.5 rounded-2xl border border-cream-200 bg-white text-xs sm:text-sm text-cocoa-900 focus:outline-none focus:ring-2 focus:ring-rose-400"
              >
                <option value="normal">Normal / Balanced</option>
                <option value="dry">Dry</option>
                <option value="oily">Oily</option>
                <option value="combination">Combination</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-cocoa-700 mb-1">
                Skin Reactivity
              </label>
              <select
                value={skinReactivity}
                onChange={(e) => setSkinReactivity(e.target.value as SkinReactivity)}
                className="w-full px-4 py-2.5 rounded-2xl border border-cream-200 bg-white text-xs sm:text-sm text-cocoa-900 focus:outline-none focus:ring-2 focus:ring-rose-400"
              >
                <option value="rarely">Rarely reacts (Standard active cadence)</option>
                <option value="sometimes">Sometimes reacts (Gentle active defaults)</option>
                <option value="easily">Reacts easily (Ultra-gentle barrier pace)</option>
              </select>
            </div>
          </div>

          <div className="pt-2 space-y-2">
            <div>
              <span className="block text-xs font-semibold text-cocoa-700">Pregnancy and breastfeeding</span>
              <p className="text-[11px] text-cocoa-500 mt-0.5">
                Optional. Update this whenever your situation changes. It only makes your routine more cautious.
              </p>
            </div>
            <ReproductiveStatusPicker value={reproductiveStatus} onChange={setReproductiveStatus} idPrefix="settings-repro" />
          </div>

          <div className="pt-2">
            <CareFields value={care} onChange={setCare} />
          </div>

          <div className="flex justify-end pt-2">
            <button type="submit" className="btn-primary text-xs">
              Save Profile Changes
            </button>
          </div>
        </form>
      </div>

      {/* Data Backup & Migration */}
      <div className="card-editorial p-6 sm:p-7 space-y-5">
        <div>
          <h3 className="font-editorial text-xl font-semibold text-cocoa-900">
            Data Portability & Storage
          </h3>
          <p className="text-xs text-cocoa-500">
            {user
              ? 'Your data is stored in this browser and synced to your Firestore account. Offline changes remain on this device until a connection is available. Export a backup or transfer data with JSON.'
              : "Your data is stored in this browser's local storage. Sign in to sync it with your Firestore account, or export a backup to transfer it between devices."}
          </p>
        </div>

        {importStatus && (
          <div
            className={`p-3.5 rounded-2xl text-xs border ${importStatus.success
              ? 'bg-sage-50 text-sage-900 border-sage-300'
              : 'bg-rose-50 text-rose-900 border-rose-300'
              }`}
          >
            {importStatus.message}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={handleExport}
            className="btn-outline text-xs"
          >
            <Download className="w-4 h-4 text-cocoa-600" />
            <span>Export Data (JSON)</span>
          </button>

          <label className="btn-outline text-xs cursor-pointer">
            <Upload className="w-4 h-4 text-cocoa-600" />
            <span>Import Data (JSON)</span>
            <input
              type="file"
              accept=".json"
              onChange={handleImportFile}
              className="hidden"
            />
          </label>

          {canLoadSampleData && (
            <button
              type="button"
              onClick={() => setIsSampleResetModalOpen(true)}
              className="btn-ghost text-xs text-cocoa-600"
            >
              <Sparkles className="w-3.5 h-3.5 text-rose-500" />
              <span>Reset with Sample Shelf</span>
            </button>
          )}
        </div>
        <p className="text-xs text-cocoa-500">
          Importing merges with what you have: matching products and days are updated, and nothing
          already on your shelf is deleted.
        </p>
      </div>

      {/* Danger Zone */}
      <div className="card-editorial p-6 sm:p-7 space-y-4 border-rose-200/80 bg-rose-50/20">
        <div>
          <h3 className="font-editorial text-xl font-semibold text-rose-900">
            Reset All Application Data
          </h3>
          <p className="text-xs text-cocoa-500 mt-1">
            Permanently clear all products, routines, check-in history, and custom settings from this device.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsClearModalOpen(true)}
          className="btn-outline text-xs text-rose-700 border-rose-300 hover:bg-rose-50"
        >
          <Trash2 className="w-3.5 h-3.5 text-rose-600" />
          <span>Clear All Data</span>
        </button>
      </div>

      {/* Authoritative Sources & About */}
      <div className="card-editorial p-6 sm:p-7 space-y-4">
        <div>
          <h3 className="font-editorial text-xl font-semibold text-cocoa-900 flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-sage-600" />
            <span>Clinical References & Evidence Sources</span>
          </h3>
          <p className="text-xs text-cocoa-500 mt-1">
            This educational tool adheres to published guidance from professional dermatological bodies:
          </p>
        </div>

        <div className="space-y-2">
          {refData.sources.map((s) => (
            <a
              key={s.id}
              href={s.url}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between p-3 rounded-2xl bg-cream-50/70 border border-cream-200 hover:bg-cream-100 transition-colors text-xs"
            >
              <div>
                <span className="font-semibold text-cocoa-900 block">{s.title}</span>
                <span className="text-[11px] text-cocoa-500">{s.organization} ({s.tier})</span>
              </div>
              <ExternalLink className="w-3.5 h-3.5 text-cocoa-400" />
            </a>
          ))}
        </div>
      </div>

      {/* Sign-out Confirmation Modal */}
      <Modal
        isOpen={isSignOutModalOpen}
        onClose={() => setIsSignOutModalOpen(false)}
        title="Sign out of this device?"
        maxWidth="sm"
      >
        <div className="space-y-4">
          <p className="text-xs text-cocoa-600 leading-relaxed">
            Your routine stays saved to your account and comes back when you sign in again. The copy on this device will be removed, and you will return to the welcome page.
          </p>
          <div className="flex items-center justify-end gap-2 pt-2">
            <button type="button" onClick={() => setIsSignOutModalOpen(false)} className="btn-ghost text-xs">
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                setIsSignOutModalOpen(false);
                void logout();
              }}
              className="btn-primary text-xs"
            >
              Yes, sign out
            </button>
          </div>
        </div>
      </Modal>

      {/* Clear Confirmation Modal */}
      <Modal
        isOpen={isClearModalOpen}
        onClose={() => setIsClearModalOpen(false)}
        title="Confirm Data Reset"
        maxWidth="sm"
      >
        <div className="space-y-4">
          <p className="text-xs text-cocoa-600 leading-relaxed">
            This action will erase all saved products, custom schedules, and check-in history. You will be redirected to the welcome onboarding flow.
          </p>
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsClearModalOpen(false)}
              className="btn-ghost text-xs"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                clearAllData();
                setIsClearModalOpen(false);
                navigate('/welcome');
              }}
              className="btn-primary text-xs bg-rose-600 hover:bg-rose-700"
            >
              Yes, Reset Everything
            </button>
          </div>
        </div>
      </Modal>

      {/* Sample Shelf Confirmation Modal */}
      <Modal
        isOpen={isSampleResetModalOpen && canLoadSampleData}
        onClose={() => setIsSampleResetModalOpen(false)}
        title="Replace Data with Sample Shelf"
        maxWidth="sm"
      >
        <div className="space-y-4">
          <p className="text-xs text-cocoa-600 leading-relaxed">
            This will replace your current profile, product shelf, and check-in history with the
            sample data. This action is only available in demo mode.
          </p>
          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIsSampleResetModalOpen(false)}
              className="btn-ghost text-xs"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleLoadSampleData}
              className="btn-primary text-xs"
            >
              Replace with Sample Shelf
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};