import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import {
  buildSupportCheckoutUrl,
  buildSupportPaymentOptions,
  getPaymentProviderName,
  SUPPORT_DEFAULT_AMOUNTS,
  SUPPORT_PREFERENCES_KEY,
} from '../../config/supportPayments.config';
import useDialogFocus from '../../hooks/useDialogFocus';
import { getContrastColor } from '../../utils/colorContrast';

// Always mounted so the payment-return toast and saved preferences are handled on page load.
const SupportModal = ({ isOpen, onClose, theme, getTextOpacity }) => {
  const supportPaymentOptions = useMemo(() => buildSupportPaymentOptions(), []);
  const [selectedPaymentOptionId, setSelectedPaymentOptionId] = useState(
    supportPaymentOptions.find((option) => option.checkoutUrl)?.id || supportPaymentOptions[0]?.id || ''
  );
  const [selectedAmount, setSelectedAmount] = useState(SUPPORT_DEFAULT_AMOUNTS[0]);
  const [customAmount, setCustomAmount] = useState('');
  const dialogRef = useDialogFocus({ isOpen, onClose });

  const customAmountValue = Number(customAmount);
  const resolvedSupportAmount = Number.isFinite(customAmountValue) && customAmountValue > 0
    ? customAmountValue
    : selectedAmount;
  const configuredPaymentOptions = useMemo(
    () => supportPaymentOptions.filter((option) => option.checkoutUrl),
    [supportPaymentOptions]
  );
  const selectedPaymentOption = supportPaymentOptions.find((option) => option.id === selectedPaymentOptionId)
    || supportPaymentOptions[0];
  const selectedPaymentProvider = getPaymentProviderName(selectedPaymentOption?.checkoutUrl);
  const isPaymentOptionConfigured = !!selectedPaymentOption?.checkoutUrl;

  useEffect(() => {
    if (!configuredPaymentOptions.length) {
      return;
    }

    if (!configuredPaymentOptions.some((option) => option.id === selectedPaymentOptionId)) {
      setSelectedPaymentOptionId(configuredPaymentOptions[0].id);
    }
  }, [configuredPaymentOptions, selectedPaymentOptionId]);

  useEffect(() => {
    try {
      const query = new URLSearchParams(window.location.search);
      const supportStatus = query.get('support');
      if (!supportStatus) {
        return;
      }

      const amountValue = Number(query.get('amount'));
      const normalizedAmount = Number.isFinite(amountValue) && amountValue > 0
        ? ` $${amountValue.toFixed(2)}`
        : '';

      if (supportStatus === 'success') {
        window.dispatchEvent(new CustomEvent('app-toast', {
          detail: {
            message: `Thank you for your support!${normalizedAmount}`,
            type: 'success',
            ttl: 3600,
          }
        }));
      } else if (supportStatus === 'cancel') {
        window.dispatchEvent(new CustomEvent('app-toast', {
          detail: {
            message: 'Payment was canceled. You can try again any time.',
            type: 'warning',
            ttl: 3000,
          }
        }));
      }

      query.delete('support');
      query.delete('amount');
      const nextQuery = query.toString();
      const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}${window.location.hash}`;
      window.history.replaceState({}, '', nextUrl);
    } catch (_error) {
      // Ignore malformed query string errors.
    }
  }, []);

  useEffect(() => {
    try {
      const rawPreferences = window.localStorage.getItem(SUPPORT_PREFERENCES_KEY);
      if (!rawPreferences) {
        return;
      }

      const parsedPreferences = JSON.parse(rawPreferences);
      if (typeof parsedPreferences?.paymentOptionId === 'string' && supportPaymentOptions.some((option) => option.id === parsedPreferences.paymentOptionId)) {
        setSelectedPaymentOptionId(parsedPreferences.paymentOptionId);
      }
      if (Number.isFinite(parsedPreferences?.amount) && parsedPreferences.amount > 0) {
        setSelectedAmount(parsedPreferences.amount);
      }
      if (typeof parsedPreferences?.customAmount === 'string') {
        setCustomAmount(parsedPreferences.customAmount);
      }
    } catch (_error) {
      // Ignore storage parse errors and keep defaults.
    }
  }, [supportPaymentOptions]);

  useEffect(() => {
    try {
      window.localStorage.setItem(SUPPORT_PREFERENCES_KEY, JSON.stringify({
        paymentOptionId: selectedPaymentOptionId,
        amount: selectedAmount,
        customAmount,
      }));
    } catch (_error) {
      // Ignore storage quota/access errors.
    }
  }, [customAmount, selectedAmount, selectedPaymentOptionId]);

  const openSupportCheckout = useCallback(() => {
    if (!selectedPaymentOption?.checkoutUrl) {
      window.dispatchEvent(new CustomEvent('app-toast', {
        detail: {
          message: `No payment link configured for ${selectedPaymentOption?.label || 'this method'} yet.`,
          type: 'warning',
          ttl: 2600,
        }
      }));
      return;
    }

    try {
      const checkoutUrl = buildSupportCheckoutUrl({
        paymentOption: selectedPaymentOption,
        amount: resolvedSupportAmount,
      });
      window.open(checkoutUrl, '_blank', 'noopener,noreferrer');
    } catch (_error) {
      window.open(selectedPaymentOption.checkoutUrl, '_blank', 'noopener,noreferrer');
    }

    onClose();
  }, [onClose, resolvedSupportAmount, selectedPaymentOption]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.7)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 2500,
        padding: 16,
      }}
      role="presentation"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="support-modal-title"
        aria-describedby="support-modal-description"
        style={{
          background: theme.card,
          borderRadius: theme.borderRadius,
          border: '1px solid rgba(255,255,255,0.1)',
          maxWidth: 460,
          width: '100%',
          padding: 20,
          boxShadow: '0 18px 40px rgba(0,0,0,0.4)'
        }}
        onClick={(event) => event.stopPropagation()}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 16 }}>
          <div>
            <h2 id="support-modal-title" style={{ margin: 0, color: theme.text, fontSize: 18, fontWeight: 700 }}>Support This App</h2>
            <p id="support-modal-description" style={{ margin: '6px 0 0', color: getTextOpacity(theme, 0.65), fontSize: 13 }}>
              Buy a beer and keep development moving.
            </p>
          </div>
          <button
            onClick={onClose}
            style={{
              border: 'none',
              background: 'transparent',
              color: getTextOpacity(theme, 0.7),
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 6,
            }}
            title="Close"
            aria-label="Close"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div style={{ marginBottom: 14 }}>
          <label htmlFor="support-payment-method" style={{ display: 'block', fontSize: 12, color: getTextOpacity(theme, 0.65), marginBottom: 8 }}>Choose payment method</label>
          <select
            id="support-payment-method"
            value={configuredPaymentOptions.length ? selectedPaymentOptionId : ''}
            onChange={(event) => setSelectedPaymentOptionId(event.target.value)}
            disabled={!configuredPaymentOptions.length}
            style={{
              width: '100%',
              border: '1px solid rgba(255,255,255,0.12)',
              borderRadius: theme.borderRadius,
              padding: '10px 12px',
              background: 'rgba(255,255,255,0.04)',
              color: theme.text,
              fontSize: 14,
              outline: 'none',
              boxSizing: 'border-box',
              opacity: configuredPaymentOptions.length ? 1 : 0.7,
            }}
          >
            {configuredPaymentOptions.length > 0 ? (
              configuredPaymentOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))
            ) : (
              <option value="">No payment method configured</option>
            )}
          </select>
        </div>

        <div style={{ marginBottom: 14 }}>
          <div id="support-amount-label" style={{ fontSize: 12, color: getTextOpacity(theme, 0.65), marginBottom: 8 }}>Choose amount</div>
          <div role="group" aria-labelledby="support-amount-label" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
            {SUPPORT_DEFAULT_AMOUNTS.map((amount) => (
              <button
                key={amount}
                aria-pressed={selectedAmount === amount && !customAmount}
                onClick={() => {
                  setSelectedAmount(amount);
                  setCustomAmount('');
                }}
                style={{
                  border: selectedAmount === amount && !customAmount ? `1px solid ${theme.accent}` : '1px solid rgba(255,255,255,0.12)',
                  borderRadius: theme.borderRadius,
                  padding: '8px 12px',
                  background: selectedAmount === amount && !customAmount ? `${theme.accent}24` : 'rgba(255,255,255,0.03)',
                  color: theme.text,
                  cursor: 'pointer',
                  fontWeight: 600,
                  fontSize: 13,
                }}
              >
                ${amount}
              </button>
            ))}
          </div>
          <input
            type="number"
            min="1"
            placeholder="Custom amount (USD)"
            aria-label="Custom amount (USD)"
            value={customAmount}
            onChange={(event) => setCustomAmount(event.target.value)}
            style={{
              width: '100%',
              border: '1px solid rgba(255,255,255,0.12)',
              borderRadius: theme.borderRadius,
              padding: '10px 12px',
              background: 'rgba(255,255,255,0.04)',
              color: theme.text,
              fontSize: 14,
              outline: 'none',
              boxSizing: 'border-box'
            }}
          />
        </div>

        <p style={{ margin: '0 0 12px', color: getTextOpacity(theme, 0.62), fontSize: 12 }}>
          Selected provider: <strong style={{ color: theme.text }}>{selectedPaymentProvider}</strong>
        </p>

        <p style={{ margin: '0 0 12px', color: getTextOpacity(theme, 0.58), fontSize: 12, lineHeight: 1.4 }}>
          To enable thank-you handling after payment, configure your provider success/cancel redirect URLs to include query params like ?support=success&amount=5 or ?support=cancel.
        </p>

        <button
          onClick={openSupportCheckout}
          disabled={!isPaymentOptionConfigured}
          style={{
            width: '100%',
            border: 'none',
            borderRadius: theme.borderRadius,
            padding: '12px 14px',
            background: isPaymentOptionConfigured ? theme.accent : 'rgba(255,255,255,0.16)',
            color: isPaymentOptionConfigured ? getContrastColor(theme.accent) : theme.text,
            cursor: isPaymentOptionConfigured ? 'pointer' : 'not-allowed',
            fontSize: 14,
            fontWeight: 700,
            opacity: isPaymentOptionConfigured ? 1 : 0.7,
          }}
          title="Open payment page"
        >
          Continue with ${resolvedSupportAmount.toFixed(2)}
        </button>
      </div>
    </div>
  );
};

export default SupportModal;
