import { useState, type FormEvent } from 'react';
import { Check, KeyRound, Plus, Save, X } from 'lucide-react';
import { DISCIPLINES, type DisciplineId } from '../../lib/constants';
import type { Profile } from '../../lib/database.types';
import { supabase } from '../../lib/supabase';

interface ProfilePageProps {
  profile: Profile;
  onUpdated: () => Promise<void>;
}

export function ProfilePage({ profile, onUpdated }: ProfilePageProps) {
  const [displayName, setDisplayName] = useState(profile.display_name);
  const [discipline, setDiscipline] = useState<DisciplineId>(profile.discipline);
  const [skills, setSkills] = useState<string[]>(profile.skills);
  const [skillInput, setSkillInput] = useState('');
  const [bio, setBio] = useState(profile.bio);
  const [timezone, setTimezone] = useState(profile.timezone || 'UTC');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Set / Change private password
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwSaving, setPwSaving] = useState(false);
  const [pwNotice, setPwNotice] = useState<string | null>(null);
  const [pwError, setPwError] = useState<string | null>(null);

  const handleUpdatePassword = async (e: FormEvent) => {
    e.preventDefault();
    setPwError(null);
    setPwNotice(null);
    if (newPassword.length < 8) {
      setPwError('Password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('Passwords do not match.');
      return;
    }
    setPwSaving(true);
    const { error: pwErr } = await supabase.auth.updateUser({ password: newPassword });
    setPwSaving(false);
    if (pwErr) {
      setPwError(pwErr.message);
      return;
    }
    setNewPassword('');
    setConfirmPassword('');
    setPwNotice('Your private password has been updated.');
  };

  const addSkill = () => {
    const clean = skillInput.trim();
    if (!clean) return;
    if (!skills.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      setSkills([...skills, clean]);
    }
    setSkillInput('');
  };

  const removeSkill = (skill: string) => {
    setSkills(skills.filter((s) => s !== skill));
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaved(false);
    setError(null);

    const { error: updateErr } = await supabase
      .from('profiles')
      .update({
        display_name: displayName.trim(),
        discipline,
        skills,
        bio: bio.trim(),
        timezone: timezone.trim() || 'UTC',
      })
      .eq('id', profile.id);

    setSaving(false);
    if (updateErr) {
      setError(updateErr.message);
      return;
    }

    setSaved(true);
    await onUpdated();
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <div className="font-mono text-xs uppercase tracking-widest text-cyan-400">
          Operator Profile
        </div>
        <h1 className="mt-1 text-2xl font-bold text-slate-100">My Profile</h1>
        <p className="mt-1 text-sm text-slate-400">
          Keep your discipline and technical skills current so teammates know who to loop into
          simulations and debug threads.
        </p>
      </div>

      <form onSubmit={handleSave} className="mc-panel space-y-5 rounded-xl p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="prof-name" className="mb-1.5 block text-xs font-medium text-slate-300">
              Display Name
            </label>
            <input
              id="prof-name"
              type="text"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="prof-discipline"
              className="mb-1.5 block text-xs font-medium text-slate-300"
            >
              Primary Discipline
            </label>
            <select
              id="prof-discipline"
              value={discipline}
              onChange={(e) => setDiscipline(e.target.value as DisciplineId)}
              className="w-full rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
            >
              {DISCIPLINES.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="prof-skills" className="mb-1.5 block text-xs font-medium text-slate-300">
            Skills & Tools (e.g. ROS 2, OpenFOAM, MPC, PyTorch, SolidWorks, Cantera)
          </label>
          <div className="flex gap-2">
            <input
              id="prof-skills"
              type="text"
              value={skillInput}
              onChange={(e) => setSkillInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addSkill();
                }
              }}
              placeholder="Add a skill and press Enter"
              className="flex-1 rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={addSkill}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:border-cyan-500/40"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
            </button>
          </div>

          {skills.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {skills.map((skill) => (
                <span
                  key={skill}
                  className="inline-flex items-center gap-1.5 rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 font-mono text-xs text-cyan-200"
                >
                  {skill}
                  <button
                    type="button"
                    onClick={() => removeSkill(skill)}
                    aria-label={`Remove ${skill}`}
                    className="text-cyan-300/70 hover:text-cyan-100"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        <div>
          <label htmlFor="prof-bio" className="mb-1.5 block text-xs font-medium text-slate-300">
            Focus / Bio
          </label>
          <textarea
            id="prof-bio"
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="What subsystems or research areas are you leading on FEAR Robot?"
            className="w-full rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="prof-tz" className="mb-1.5 block text-xs font-medium text-slate-300">
              Timezone
            </label>
            <input
              id="prof-tz"
              type="text"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              placeholder="UTC+1 / Europe/London"
              className="w-full rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 font-mono text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
            />
          </div>
          <div>
            <div className="mb-1.5 text-xs font-medium text-slate-300">Account Role</div>
            <div className="rounded-lg border border-slate-800 bg-[#070B12] px-3 py-2 font-mono text-sm text-slate-400">
              {profile.role.toUpperCase()} · {profile.email}
            </div>
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            {error}
          </div>
        )}

        <div className="flex items-center justify-between pt-2">
          <span className="text-xs text-emerald-300">
            {saved && (
              <span className="inline-flex items-center gap-1">
                <Check className="h-4 w-4" /> Profile saved
              </span>
            )}
          </span>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>

      {/* Set / Change Private Password */}
      <form onSubmit={handleUpdatePassword} className="mc-panel space-y-4 rounded-xl p-6">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-cyan-400" />
          <h2 className="text-sm font-semibold text-slate-100">Set / Change Your Password</h2>
        </div>
        <p className="text-xs text-slate-400">
          Invited via email or Magic Link? Set your own private password here so you can sign in
          anytime with Email &amp; Password.
        </p>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="new-pw" className="mb-1.5 block text-xs font-medium text-slate-300">
              New Password
            </label>
            <input
              id="new-pw"
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="w-full rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="confirm-pw" className="mb-1.5 block text-xs font-medium text-slate-300">
              Confirm Password
            </label>
            <input
              id="confirm-pw"
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repeat password"
              className="w-full rounded-lg border border-slate-700 bg-[#070B12] px-3 py-2 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none"
            />
          </div>
        </div>

        {pwError && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
            {pwError}
          </div>
        )}
        {pwNotice && (
          <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
            {pwNotice}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={pwSaving}
            className="inline-flex items-center gap-2 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-4 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25 disabled:opacity-50"
          >
            <KeyRound className="h-3.5 w-3.5" />
            {pwSaving ? 'Updating...' : 'Update Password'}
          </button>
        </div>
      </form>
    </div>
  );
}
