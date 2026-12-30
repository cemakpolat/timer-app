import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Coffee, Heart, HeartHandshake } from 'lucide-react';
import { Button, Modal, Select } from '../ui';
import '../../styles/ff-app.css';
import {
  buildSupportCheckoutUrl,
  buildSupportPaymentOptions,
  getPaymentProviderName,
  SUPPORT_DEFAULT_AMOUNTS,
  SUPPORT_PREFERENCES_KEY,
} from '../../config/supportPayments.config';
import useDialogFocus from '../../hooks/useDialogFocus';

// Always mounted so the payment-return toast and saved preferences are handled on page load.
const SupportModal = ({ isOpen, onClose }) => {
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

  const hasPaymentOptions = configuredPaymentOptions.length > 0;

  return (
    <Modal
      dialogRef={dialogRef}
      onClose={onClose}
      titleId="support-modal-title"
      describedBy="support-modal-description"
      title="Support This App"
      subtitle="Buy a beer and keep development moving."
      icon={<Heart size={22} strokeWidth={1.75} />}
      size="sm"
      className="ff-support"
      footer={
        <Button
          block
          size="lg"
          onClick={openSupportCheckout}
          disabled={!isPaymentOptionConfigured}
          title="Open payment page"
          icon={<HeartHandshake size={18} strokeWidth={1.75} aria-hidden="true" />}
        >
          Continue with ${resolvedSupportAmount.toFixed(2)}
        </Button>
      }
    >
      <div className="ff-form">
        <div className="ff-support__hero">
          <Coffee size={20} strokeWidth={1.75} aria-hidden="true" />
          <p id="support-modal-description" style={{ margin: 0 }}>
            Focus &amp; Fit is built by a small team. Every contribution helps us ship new features and keep the app ad-free.
          </p>
        </div>

        <div className="ff-field">
          <label htmlFor="support-payment-method" className="ff-field__label">Choose payment method</label>
          <Select
            id="support-payment-method"
            className="ff-input ff-select"
            value={hasPaymentOptions ? selectedPaymentOptionId : ''}
            onChange={(event) => setSelectedPaymentOptionId(event.target.value)}
            disabled={!hasPaymentOptions}
          >
            {hasPaymentOptions ? (
              configuredPaymentOptions.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.label}
                </option>
              ))
            ) : (
              <option value="">No payment method configured</option>
            )}
          </Select>
        </div>

        <div className="ff-field">
          <div id="support-amount-label" className="ff-field__label">Choose amount</div>
          <div role="group" aria-labelledby="support-amount-label" className="ff-support__amounts">
            {SUPPORT_DEFAULT_AMOUNTS.map((amount) => (
              <Button
                key={amount}
                variant="secondary"
                aria-pressed={selectedAmount === amount && !customAmount}
                onClick={() => {
                  setSelectedAmount(amount);
                  setCustomAmount('');
                }}
              >
                ${amount}
              </Button>
            ))}
          </div>
          <input
            type="number"
            min="1"
            inputMode="decimal"
            className="ff-input"
            placeholder="Custom amount (USD)"
            aria-label="Custom amount (USD)"
            value={customAmount}
            onChange={(event) => setCustomAmount(event.target.value)}
          />
        </div>

        <div className="ff-kv">
          <span>Selected provider</span>
          <strong>{selectedPaymentProvider}</strong>
        </div>

        <p className="ff-hint" style={{ margin: 0 }}>
          To enable thank-you handling after payment, configure your provider success/cancel redirect URLs to include query params like ?support=success&amp;amount=5 or ?support=cancel.
        </p>
      </div>
    </Modal>
  );
};

export default SupportModal;
