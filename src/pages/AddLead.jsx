import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Button from '../components/common/Button';
import Dropdown from '../components/common/Dropdown';
import Input from '../components/common/Input';
import PageHeader from '../components/common/PageHeader';
import {
  IconArrowLeft,
  IconCheckCircle,
} from '../components/common/Icons';
import { useAuth } from '../context/AuthContext';
import { useLeads } from '../context/LeadsContext';
import { useToast } from '../context/ToastContext';
import {
  LEAD_SOURCES,
  LEAD_STAGES,
  LOST_REASONS,
  SALES_REPS,
} from '../data/mockLeads';
import { getApiErrorMessage, leadsApi } from '../services/api';
import { sanitizePhone } from '../utils/formatters';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function AddLead() {
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const navigate = useNavigate();
  const { user, isAdmin } = useAuth();
  const { leads, updateLead } = useLeads();
  const { showToast } = useToast();

  const existingLead = useMemo(
    () => (isEditMode ? leads.find((l) => l.id === id) : null),
    [isEditMode, leads, id]
  );

  const [assignees, setAssignees] = useState([]);
  const [submitting, setSubmitting] = useState(false);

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
    assignedTo: isAdmin ? '' : String(user?.id || ''),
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
    if (isEditMode || !isAdmin) return undefined;
    let active = true;
    leadsApi
      .list({ page: 1, limit: 1 })
      .then((res) => {
        if (!active) return;
        const list = Array.isArray(res.data?.assignees) ? res.data.assignees : [];
        setAssignees(list);
        if (list.length > 0) {
          setForm((prev) => ({
            ...prev,
            assignedTo: prev.assignedTo || String(user?.id || list[0].id),
          }));
        }
      })
      .catch(() => {
        // Fallback handled by backend defaulting to current user if unassigned
      });
    return () => {
      active = false;
    };
  }, [isEditMode, isAdmin, user?.id]);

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
        assignedTo: isAdmin ? String(user?.id || '') : String(user?.id || ''),
        requirement: '',
      });
      setErrors({});
      setTouched({});
    }
  }, [isEditMode, existingLead, isAdmin, user?.id, user?.name]);

  if (isEditMode && !existingLead) {
    return (
      <div className="animate-fade-in max-w-xl mx-auto mt-10 rounded-2xl border border-line bg-surface-card p-8 text-center shadow-card">
        <h1 className="text-xl font-bold text-ink-primary">Lead Not Found</h1>
        <p className="text-sm text-ink-secondary mt-2">
          The requested lead record ({id}) could not be found in the current session.
        </p>
        <Button onClick={() => navigate('/leads')} className="mt-5">
          <IconArrowLeft className="w-4 h-4" />
          <span>Back to Leads</span>
        </Button>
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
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

    if (isEditMode) {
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
      updateLead(id, payload);
      showToast({
        title: 'Lead updated',
        message: `${payload.name} has been saved successfully.`,
        type: 'success',
      });
      navigate(`/leads/${id}`);
      return;
    }

    setSubmitting(true);
    try {
      const apiPayload = {
        name: form.name.trim(),
        phone: sanitizePhone(form.phone),
        email: form.email.trim() || null,
        company: form.company.trim() || null,
        source: form.source,
        stage: form.stage || 'New',
        assigned_to: isAdmin
          ? form.assignedTo
            ? Number(form.assignedTo)
            : null
          : user?.id
          ? Number(user.id)
          : null,
        follow_up_at: form.followUpDate || null,
      };
      await leadsApi.create(apiPayload);
      showToast({
        title: 'Lead saved',
        message: `${apiPayload.name} has been saved to the database.`,
        type: 'success',
      });
      navigate('/leads');
    } catch (err) {
      showToast({
        title: 'Failed to save lead',
        message: getApiErrorMessage(err, 'Could not save the lead to the server.'),
        type: 'error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="animate-fade-in max-w-4xl mx-auto space-y-6">
      <PageHeader
        backLabel="Back to Leads List"
        onBack={() => navigate('/leads')}
        title={isEditMode ? `Edit Lead — ${existingLead.name}` : 'Add New Lead'}
        subtitle={
          isEditMode
            ? 'Update enquiry details, stage progress, or next follow-up date.'
            : 'Capture a new sales enquiry with contact details and pipeline stage.'
        }
      />

      <form
        onSubmit={handleSubmit}
        noValidate
        className="rounded-2xl border border-line bg-surface-card shadow-card overflow-hidden theme-transition"
      >
        <div className="p-6 sm:p-8 space-y-6">
          <div>
            <h2 className="text-sm font-bold text-ink-primary pb-2 border-b border-line mb-4">
              Contact & Organization Details
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <Input
                ref={fieldRefs.name}
                id="lead-name"
                name="name"
                type="text"
                label="Name"
                required
                value={form.name}
                onChange={(e) => handleChange('name', e.target.value)}
                onBlur={() => handleBlur('name')}
                error={touched.name ? errors.name : ''}
                placeholder="e.g., Rohan Deshmukh"
              />

              <Input
                ref={fieldRefs.phone}
                id="lead-phone"
                name="phone"
                type="tel"
                inputMode="numeric"
                label="Phone"
                required
                value={form.phone}
                onChange={(e) => handleChange('phone', e.target.value)}
                onBlur={() => handleBlur('phone')}
                error={touched.phone ? errors.phone : ''}
                helperText="10–15 digits. Spaces and dashes are removed automatically."
                placeholder="e.g., 9820145678"
              />

              <Input
                ref={fieldRefs.email}
                id="lead-email"
                name="email"
                type="email"
                spellCheck={false}
                label="Email"
                value={form.email}
                onChange={(e) => handleChange('email', e.target.value)}
                onBlur={() => handleBlur('email')}
                error={touched.email ? errors.email : ''}
                placeholder="name@company.com"
              />

              <Input
                id="lead-company"
                name="company"
                type="text"
                label="Company"
                value={form.company}
                onChange={(e) => handleChange('company', e.target.value)}
                placeholder="e.g., FinBridge Technologies"
              />
            </div>
          </div>

          <div>
            <h2 className="text-sm font-bold text-ink-primary pb-2 border-b border-line mb-4">
              Pipeline & Deal Information
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <Dropdown
                ref={fieldRefs.source}
                id="lead-source"
                name="source"
                label="Source"
                required
                placeholder="Select source..."
                options={LEAD_SOURCES}
                value={form.source}
                onChange={(e) => handleChange('source', e.target.value)}
                onBlur={() => handleBlur('source')}
                error={touched.source ? errors.source : ''}
              />

              <Dropdown
                id="lead-stage"
                name="stage"
                label="Stage"
                options={LEAD_STAGES}
                value={form.stage}
                onChange={(e) => handleChange('stage', e.target.value)}
              />

              {form.stage === 'Lost' && (
                <div className="sm:col-span-2 animate-fade-in">
                  <Dropdown
                    ref={fieldRefs.lostReason}
                    id="lead-lost-reason"
                    name="lostReason"
                    label="Lost Reason"
                    required
                    placeholder="Select lost reason..."
                    options={LOST_REASONS}
                    value={form.lostReason}
                    onChange={(e) => handleChange('lostReason', e.target.value)}
                    onBlur={() => handleBlur('lostReason')}
                    error={touched.lostReason ? errors.lostReason : ''}
                  />
                </div>
              )}

              <Input
                ref={fieldRefs.expectedValue}
                id="lead-value"
                name="expectedValue"
                type="number"
                min="0"
                step="1000"
                label="Expected Value (INR)"
                prefix="₹"
                value={form.expectedValue}
                onChange={(e) => handleChange('expectedValue', e.target.value)}
                onBlur={() => handleBlur('expectedValue')}
                error={touched.expectedValue ? errors.expectedValue : ''}
                placeholder="250000"
              />

              <Input
                id="lead-followup"
                name="followUpDate"
                type="date"
                label="Next Follow-up Date"
                value={form.followUpDate}
                onChange={(e) => handleChange('followUpDate', e.target.value)}
              />

              {isAdmin ? (
                <div className="sm:col-span-2">
                  <Dropdown
                    id="lead-assigned"
                    name="assignedTo"
                    label="Assigned To"
                    options={
                      isEditMode
                        ? SALES_REPS
                        : assignees.length > 0
                        ? assignees.map((rep) => ({
                            value: String(rep.id),
                            label: `${rep.name} (${rep.role})`,
                          }))
                        : user?.id
                        ? [{ value: String(user.id), label: user.name }]
                        : []
                    }
                    value={form.assignedTo}
                    onChange={(e) => handleChange('assignedTo', e.target.value)}
                  />
                </div>
              ) : (
                <div className="sm:col-span-2 rounded-xl border border-line bg-surface-muted/40 px-4 py-3 flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-ink-secondary">Assigned Sales Representative</span>
                  <span className="font-bold text-brand-primary">
                    {user?.name || 'Sales User'} (Auto-assigned)
                  </span>
                </div>
              )}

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
                  className="w-full px-3.5 py-2.5 rounded-xl border border-line-strong bg-surface-card text-sm text-ink-primary placeholder:text-ink-muted focus:border-brand-primary focus:ring-2 focus:ring-[#4F83CC]/20 focus:outline-none resize-y min-h-[104px]"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="px-6 sm:px-8 py-4 bg-surface-muted/40 border-t border-line flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-3">
          <Button
            variant="secondary"
            onClick={() => navigate(isEditMode ? `/leads/${id}` : '/leads')}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={submitting}>
            <IconCheckCircle className="w-4 h-4" />
            <span>{submitting ? 'Saving...' : isEditMode ? 'Save Changes' : 'Save Lead'}</span>
          </Button>
        </div>
      </form>
    </div>
  );
}
