import React, { useEffect, useState } from 'react';
import { Dialog } from '../ui/dialog';
import { Button } from '../ui/button';
import { Input, Label, Select } from '../ui/input';
import type { CurrencyCode, TutorProfile } from '../../types/tutorflow';

interface UpiSettingsModalProps {
  open: boolean;
  onClose: () => void;
  profile: TutorProfile;
  onSave: (updates: Partial<Pick<TutorProfile, 'displayName' | 'instituteName' | 'phone' | 'upiId' | 'currency'>>) => Promise<void>;
}

export function UpiSettingsModal({
  open,
  onClose,
  profile,
  onSave,
}: UpiSettingsModalProps) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [instituteName, setInstituteName] = useState(profile.instituteName);
  const [phone, setPhone] = useState(profile.phone || '');
  const [upiId, setUpiId] = useState(profile.upiId || '');
  const [currency, setCurrency] = useState<CurrencyCode>(profile.currency);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setDisplayName(profile.displayName);
      setInstituteName(profile.instituteName);
      setPhone(profile.phone || '');
      setUpiId(profile.upiId || '');
      setCurrency(profile.currency);
    }
  }, [open, profile]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave({
        displayName: displayName.trim() || profile.displayName,
        instituteName: instituteName.trim() || 'guruLog AI',
        phone: phone.trim(),
        upiId: upiId.trim(),
        currency,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Customize Branding & UPI Profile"
      description="Personalize the name shown inside your workspace, reports, and reminders. The website name and icon always stay guruLog AI."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-700 dark:bg-slate-800/50">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Label htmlFor="up-inst" className="mb-0">
              In-App Display Name (Your Name / Academy / Coaching)
            </Label>
            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => setInstituteName(displayName.trim() || profile.displayName)}
                className="font-medium text-emerald-700 hover:underline dark:text-emerald-400 cursor-pointer"
              >
                Use my name
              </button>
              <span className="text-slate-300 dark:text-slate-600">|</span>
              <button
                type="button"
                onClick={() => setInstituteName('guruLog AI')}
                className="font-medium text-slate-600 hover:underline dark:text-slate-300 cursor-pointer"
              >
                Reset to guruLog AI
              </button>
            </div>
          </div>
          <Input
            id="up-inst"
            value={instituteName}
            onChange={(e) => setInstituteName(e.target.value)}
            placeholder="e.g., Sharma Coaching Classes or guruLog AI"
            required
          />
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Updates the header, WhatsApp messages, and report cards. Your mobile &amp; browser thumbnail and tab name always stay <strong>guruLog AI</strong>.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="up-name">Your Name</Label>
            <Input
              id="up-name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              required
            />
          </div>
          <div>
            <Label htmlFor="up-phone">Your WhatsApp Phone (optional)</Label>
            <Input
              id="up-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 98765 43210"
            />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <Label htmlFor="up-upi">Default Direct UPI ID (GPay / PhonePe / Paytm / BHIM)</Label>
            <Input
              id="up-upi"
              value={upiId}
              onChange={(e) => setUpiId(e.target.value)}
              placeholder="yourname@okhdfcbank or 9876543210@ybl"
            />
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Automatically included inside every WhatsApp fee reminder message.
            </p>
          </div>
          <div>
            <Label htmlFor="up-currency">Fee Currency</Label>
            <Select
              id="up-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
            >
              <option value="INR">INR (₹)</option>
              <option value="USD">USD ($)</option>
            </Select>
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving...' : 'Save Profile'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
