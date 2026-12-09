import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  IconAlertCircle,
  IconArrowLeft,
  IconCheckCircle,
} from '../components/Icons';
import { useAuth } from '../context/AuthContext';
import { useLeads } from '../context/LeadsContext';
import { useToast } from '../context/ToastContext';
import {
  LEAD_SOURCES,
  LEAD_STAGES,
  LOST_REASONS,
  SALES_REPS,
} from '../data/mockLeads';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function sanitizePhone(value) {
  return String(value || '').replace(/[\s-]/g, '');
}

export default function AddEditLead() {
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();
  const { leads, addLead, updateLead } = useLeads();
  const { showToast } = useToast();

  const existingLead = useMemo(
    () => (isEditMode ? leads.find((l) => l.id === id) : null),
    [isEditMode, leads, id]
  );

  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    company: '',
    source: '',
    stage: 'New',
    lostReason: '',
    expectedValue: '',
    followUpDate: '',
    assignedTo: isAdmin ? SALES_REPS[0] : user?.name || SALES_REPS[0],
    requirement: '',
  });

  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});

  const fieldRefs = {
    name: useRef(null),
    phone: useRef(null),
    email: useRef(null),
    source: useRef(null),
    lostReason: useRef(null),
    expectedValue: useRef(null),
  };

  useEffect(() => {
    if (isEditMode && existingLead) {
      setForm({
        name: existingLead.name || '',
        phone: existingLead.phone || '',
        email: existingLead.email || '',
        company: existingLead.company || '',
        source: existingLead.source || '',
        stage: existingLead.stage || 'New',
        lostReason: existingLead.lostReason || '',
        expectedValue:
          existingLead.expectedValue !== undefined && existingLead.expectedValue !== null
            ? String(existingLead.expectedValue)
            : '',
        followUpDate: existingLead.followUpDate || '',
        assignedTo: existingLead.assignedTo || user?.name || SALES_REPS[0],
        requirement: existingLead.requirement || '',
      });
      setErrors({});
      setTouched({});
    } else if (!isEditMode) {
      setForm({
        name: '',
        phone: '',
        email: '',
        company: '',
        source: '',
        stage: 'New',
        lostReason: '',
        expectedValue: '',
        followUpDate: '',
        assignedTo: isAdmin ? SALES_REPS[0] : user?.name || SALES_REPS[0],
        requirement: '',
      });
      setErrors({});
      setTouched({});
    }
  }, [isEditMode, existingLead, isAdmin, user?.name]);

  if (isEditMode && !existingLead) {
    return (
      <div className="animate-fade-in max-w-xl mx-auto mt-10 rounded-2xl border border-line bg-surface-card p-8 text-center shadow-card">
        <h1 className="text-xl font-bold text-ink-primary">Lead Not Found</h1>
        <p className="text-sm text-ink-secondary mt-2">
          The requested lead record ({id}) could not be found in the current session.
        </p>
        <button
          type="button"
          onClick={() => navigate('/leads')}
          className="btn-press mt-5 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-brand-primary hover:bg-brand-primaryHover text-white text-sm font-semibold shadow-soft"
        >
          <IconArrowLeft className="w-4 h-4" />
          <span>Back to Leads</span>
        </button>
      </div>
    );
  }

  const validateField = (fieldName, values) => {
    const val = values[fieldName];

    if (fieldName === 'name') {
      if (!String(val || '').trim()) return 'Lead name is required.';
      if (String(val).trim().length < 2) return 'Name must be at least 2 characters.';
    }

    if (fieldName === 'phone') {
      const cleaned = sanitizePhone(val);
      if (!cleaned) return 'Phone number is required.';
      if (!/^\d+$/.test(cleaned)) {
        return 'Phone number must contain digits only (spaces and dashes are removed automatically).';
      }
      if (cleaned.length < 10 || cleaned.length > 15) {
        return 'Phone number must be between 10 and 15 digits.';
      }
    }

    if (fieldName === 'email') {
      const trimmed = String(val || '').trim();
      if (trimmed && !EMAIL_REGEX.test(trimmed)) {
        return 'Please enter a valid email address.';
      }
    }

    if (fieldName === 'source') {
      if (!val) return 'Please select a lead source.';
    }

    if (fieldName === 'lostReason') {
      if (values.stage === 'Lost' && !String(val || '').trim()) {
        return 'Please specify a reason when stage is marked as Lost.';
      }
    }

    if (fieldName === 'expectedValue') {
      if (val !== '' && val !== null && val !== undefined) {
        const num = Number(val);
        if (Number.isNaN(num)) return 'Expected value must be a valid number.';
        if (num < 0) return 'Expected value cannot be negative.';
      }
    }

    return '';
  };

  const handleChange = (field, rawValue) => {
    const nextValue = field === 'phone' ? sanitizePhone(rawValue) : rawValue;

    setForm((prev) => {
      const updated = {
        ...prev,
        [field]: nextValue,
      };
      if (field === 'stage' && nextValue !== 'Lost') {
        updated.lostReason = '';
      }

      if (errors[field]) {
        setErrors((prevErr) => ({
          ...prevErr,
          [field]: validateField(field, updated),
        }));
      }
      if (field === 'stage' && nextValue !== 'Lost' && errors.lostReason) {
        setErrors((prevErr) => ({ ...prevErr, lostReason: '' }));
      }
      return updated;
    });
  };

  const handleBlur = (field) => {
    setTouched((prev) => ({ ...prev, [field]: true }));
    const err = validateField(field, form);
    setErrors((prev) => ({ ...prev, [field]: err }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const fieldsToCheck = ['name', 'phone', 'email', 'source', 'expectedValue', 'lostReason'];
    const nextErrors = {};
    const nextTouched = {};

    fieldsToCheck.forEach((f) => {
      nextTouched[f] = true;
      const err = validateField(f, form);
      if (err) nextErrors[f] = err;
    });

    if (Object.keys(nextErrors).length > 0) {
      setTouched((prev) => ({ ...prev, ...nextTouched }));
      setErrors(nextErrors);
      const firstInvalid = fieldsToCheck.find((f) => nextErrors[f]);
      if (firstInvalid && fieldRefs[firstInvalid]?.current) {
        fieldRefs[firstInvalid].current.focus();
      }
      showToast({
        title: 'Please check the form',
        message: 'Fix the highlighted fields before saving this lead.',
        type: 'error',
      });
      return;
    }

    const payload = {
      name: form.name.trim(),
      phone: sanitizePhone(form.phone),
      email: form.email.trim(),
      company: form.company.trim(),
      source: form.source,
      stage: form.stage,
      lostReason: form.stage === 'Lost' ? form.lostReason.trim() : '',
      expectedValue: form.expectedValue === '' ? 0 : Number(form.expectedValue),
      followUpDate: form.followUpDate,
      assignedTo: isAdmin ? form.assignedTo : existingLead?.assignedTo || user?.name || SALES_REPS[0],
      requirement: form.requirement.trim(),
    };

    if (isEditMode) {
      updateLead(id, payload);
      showToast({
        title: 'Lead updated',
        message: `${payload.name} has been saved successfully.`,
        type: 'success',
      });
    } else {
      addLead(payload);
      showToast({
        title: 'Lead created',
        message: `${payload.name} has been added to your pipeline.`,
        type: 'success',
      });
    }

    navigate('/leads');
  };

  const inputClass = (hasError) =>
    `w-full px-3.5 py-2.5 rounded-xl border text-sm bg-surface-card text-ink-primary placeholder:text-ink-muted focus:outline-none focus:ring-2 ${
      hasError
        ? 'border-[#D95357] focus:border-[#D95357] focus:ring-[#D95357]/20'
        : 'border-line-strong focus:border-brand-primary focus:ring-[#4F83CC]/20'
    }`;

  return (
    <div className="animate-fade-in max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <button
            type="button"
            onClick={() => navigate('/leads')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-secondary hover:text-brand-primary mb-2"
          >
            <IconArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Leads List</span>
          </button>
          <h1 className="text-2xl font-bold tracking-tight text-ink-primary">
            {isEditMode ? `Edit Lead — ${existingLead.name}` : 'Add New Lead'}
          </h1>
          <p className="text-sm text-ink-secondary mt-0.5">
            {isEditMode
              ? 'Update enquiry details, stage progress, or next follow-up date.'
              : 'Capture a new sales enquiry with contact details and pipeline stage.'}
          </p>
        </div>
      </div>

      {/* Form Card */}
      <form
        onSubmit={handleSubmit}
        noValidate
        className="rounded-2xl border border-line bg-surface-card shadow-card overflow-hidden theme-transition"
      >
        <div className="p-6 sm:p-8 space-y-6">
          {/* Section 1: Contact Details */}
          <div>
            <h2 className="text-sm font-bold text-ink-primary pb-2 border-b border-line mb-4">
              Contact & Organization Details
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {/* Name */}
              <div>
                <label htmlFor="lead-name" className="block text-xs font-semibold text-ink-primary mb-1.5">
                  Name <span className="text-[#C94A4A]" aria-hidden="true">*</span>
                </label>
                <input
                  ref={fieldRefs.name}
                  id="lead-name"
                  name="name"
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => handleChange('name', e.target.value)}
                  onBlur={() => handleBlur('name')}
                  aria-invalid={Boolean(touched.name && errors.name)}
                  aria-describedby={errors.name ? 'lead-name-error' : undefined}
                  placeholder="e.g., Rohan Deshmukh"
                  className={inputClass(touched.name && errors.name)}
                />
                {touched.name && errors.name && (
                  <p id="lead-name-error" role="alert" className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-[#C03A3E] dark:text-[#F2A4A6]">
                    <IconAlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{errors.name}</span>
                  </p>
                )}
              </div>

              {/* Phone */}
              <div>
                <label htmlFor="lead-phone" className="block text-xs font-semibold text-ink-primary mb-1.5">
                  Phone <span className="text-[#C94A4A]" aria-hidden="true">*</span>
                </label>
                <input
                  ref={fieldRefs.phone}
                  id="lead-phone"
                  name="phone"
                  type="tel"
                  inputMode="numeric"
                  required
                  value={form.phone}
                  onChange={(e) => handleChange('phone', e.target.value)}
                  onBlur={() => handleBlur('phone')}
                  aria-invalid={Boolean(touched.phone && errors.phone)}
                  aria-describedby={errors.phone ? 'lead-phone-error' : 'lead-phone-help'}
                  placeholder="e.g., 9820145678"
                  className={inputClass(touched.phone && errors.phone)}
                />
                {touched.phone && errors.phone ? (
                  <p id="lead-phone-error" role="alert" className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-[#C03A3E] dark:text-[#F2A4A6]">
                    <IconAlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{errors.phone}</span>
                  </p>
                ) : (
                  <p id="lead-phone-help" className="mt-1 text-[11px] text-ink-muted">
                    10–15 digits. Spaces and dashes are removed automatically.
                  </p>
                )}
              </div>

              {/* Email */}
              <div>
                <label htmlFor="lead-email" className="block text-xs font-semibold text-ink-primary mb-1.5">
                  Email
                </label>
                <input
                  ref={fieldRefs.email}
                  id="lead-email"
                  name="email"
                  type="email"
                  spellCheck={false}
                  value={form.email}
                  onChange={(e) => handleChange('email', e.target.value)}
                  onBlur={() => handleBlur('email')}
                  aria-invalid={Boolean(touched.email && errors.email)}
                  aria-describedby={errors.email ? 'lead-email-error' : undefined}
                  placeholder="name@company.com"
                  className={inputClass(touched.email && errors.email)}
                />
                {touched.email && errors.email && (
                  <p id="lead-email-error" role="alert" className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-[#C03A3E] dark:text-[#F2A4A6]">
                    <IconAlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{errors.email}</span>
                  </p>
                )}
              </div>

              {/* Company */}
              <div>
                <label htmlFor="lead-company" className="block text-xs font-semibold text-ink-primary mb-1.5">
                  Company
                </label>
                <input
                  id="lead-company"
                  name="company"
                  type="text"
                  value={form.company}
                  onChange={(e) => handleChange('company', e.target.value)}
                  placeholder="e.g., FinBridge Technologies"
                  className={inputClass(false)}
                />
              </div>
            </div>
          </div>

          {/* Section 2: Qualification & Pipeline */}
          <div>
            <h2 className="text-sm font-bold text-ink-primary pb-2 border-b border-line mb-4">
              Pipeline & Deal Information
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {/* Source */}
              <div>
                <label htmlFor="lead-source" className="block text-xs font-semibold text-ink-primary mb-1.5">
                  Source <span className="text-[#C94A4A]" aria-hidden="true">*</span>
                </label>
                <select
                  ref={fieldRefs.source}
                  id="lead-source"
                  name="source"
                  required
                  value={form.source}
                  onChange={(e) => handleChange('source', e.target.value)}
                  onBlur={() => handleBlur('source')}
                  aria-invalid={Boolean(touched.source && errors.source)}
                  aria-describedby={errors.source ? 'lead-source-error' : undefined}
                  className={inputClass(touched.source && errors.source)}
                >
                  <option value="">Select source...</option>
                  {LEAD_SOURCES.map((src) => (
                    <option key={src} value={src}>
                      {src}
                    </option>
                  ))}
                </select>
                {touched.source && errors.source && (
                  <p id="lead-source-error" role="alert" className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-[#C03A3E] dark:text-[#F2A4A6]">
                    <IconAlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{errors.source}</span>
                  </p>
                )}
              </div>

              {/* Stage */}
              <div>
                <label htmlFor="lead-stage" className="block text-xs font-semibold text-ink-primary mb-1.5">
                  Stage
                </label>
                <select
                  id="lead-stage"
                  name="stage"
                  value={form.stage}
                  onChange={(e) => handleChange('stage', e.target.value)}
                  className={inputClass(false)}
                >
                  {LEAD_STAGES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              {/* Conditional Lost Reason */}
              {form.stage === 'Lost' && (
                <div className="sm:col-span-2 animate-fade-in">
                  <label htmlFor="lead-lost-reason" className="block text-xs font-semibold text-ink-primary mb-1.5">
                    Lost Reason <span className="text-[#C94A4A]" aria-hidden="true">*</span>
                  </label>
                  <select
                    ref={fieldRefs.lostReason}
                    id="lead-lost-reason"
                    name="lostReason"
                    value={form.lostReason}
                    onChange={(e) => handleChange('lostReason', e.target.value)}
                    onBlur={() => handleBlur('lostReason')}
                    aria-invalid={Boolean(touched.lostReason && errors.lostReason)}
                    aria-describedby={errors.lostReason ? 'lead-lost-error' : undefined}
                    className={inputClass(touched.lostReason && errors.lostReason)}
                  >
                    <option value="">Select lost reason...</option>
                    {LOST_REASONS.map((reason) => (
                      <option key={reason} value={reason}>
                        {reason}
                      </option>
                    ))}
                  </select>
                  {touched.lostReason && errors.lostReason && (
                    <p id="lead-lost-error" role="alert" className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-[#C03A3E] dark:text-[#F2A4A6]">
                      <IconAlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{errors.lostReason}</span>
                    </p>
                  )}
                </div>
              )}

              {/* Expected Value (INR) */}
              <div>
                <label htmlFor="lead-value" className="block text-xs font-semibold text-ink-primary mb-1.5">
                  Expected Value (INR)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-ink-muted pointer-events-none">
                    ₹
                  </span>
                  <input
                    ref={fieldRefs.expectedValue}
                    id="lead-value"
                    name="expectedValue"
                    type="number"
                    min="0"
                    step="1000"
                    value={form.expectedValue}
                    onChange={(e) => handleChange('expectedValue', e.target.value)}
                    onBlur={() => handleBlur('expectedValue')}
                    aria-invalid={Boolean(touched.expectedValue && errors.expectedValue)}
                    aria-describedby={errors.expectedValue ? 'lead-value-error' : undefined}
                    placeholder="250000"
                    className={`${inputClass(touched.expectedValue && errors.expectedValue)} pl-8`}
                  />
                </div>
                {touched.expectedValue && errors.expectedValue && (
                  <p id="lead-value-error" role="alert" className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-[#C03A3E] dark:text-[#F2A4A6]">
                    <IconAlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{errors.expectedValue}</span>
                  </p>
                )}
              </div>

              {/* Next Follow-up Date */}
              <div>
                <label htmlFor="lead-followup" className="block text-xs font-semibold text-ink-primary mb-1.5">
                  Next Follow-up Date
                </label>
                <input
                  id="lead-followup"
                  name="followUpDate"
                  type="date"
                  value={form.followUpDate}
                  onChange={(e) => handleChange('followUpDate', e.target.value)}
                  className={inputClass(false)}
                />
              </div>

              {/* Assigned To (Admin only) */}
              {isAdmin && (
                <div className="sm:col-span-2">
                  <label htmlFor="lead-assigned" className="block text-xs font-semibold text-ink-primary mb-1.5">
                    Assigned To
                  </label>
                  <select
                    id="lead-assigned"
                    name="assignedTo"
                    value={form.assignedTo}
                    onChange={(e) => handleChange('assignedTo', e.target.value)}
                    className={inputClass(false)}
                  >
                    {SALES_REPS.map((rep) => (
                      <option key={rep} value={rep}>
                        {rep}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Requirement */}
              <div className="sm:col-span-2">
                <label htmlFor="lead-requirement" className="block text-xs font-semibold text-ink-primary mb-1.5">
                  Requirement
                </label>
                <textarea
                  id="lead-requirement"
                  name="requirement"
                  rows={4}
                  value={form.requirement}
                  onChange={(e) => handleChange('requirement', e.target.value)}
                  placeholder="Describe client requirements, seat count, timeline, or special notes..."
                  className={`${inputClass(false)} resize-y min-h-[104px]`}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 sm:px-8 py-4 bg-surface-muted/40 border-t border-line flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => navigate('/leads')}
            className="btn-press px-5 py-2.5 rounded-xl border border-line bg-surface-card hover:bg-surface-hover text-sm font-semibold text-ink-secondary text-center"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="btn-press inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-brand-primary hover:bg-brand-primaryHover text-white text-sm font-semibold shadow-soft hover:shadow-card"
          >
            <IconCheckCircle className="w-4 h-4" />
            <span>Save Lead</span>
          </button>
        </div>
      </form>
    </div>
  );
}
