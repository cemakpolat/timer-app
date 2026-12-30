import React from 'react';

// Global keyframes and responsive tweaks shared by the app shell.
export default function AppStyles() {
  return (
    <style>{`
      @keyframes pulseTimer {
        0%, 100% { transform: scale(1); }
        50% { transform: scale(1.1); }
      }
      @keyframes confetti {
        0% { transform: translateY(-100vh) rotate(0deg); opacity: 1; }
        100% { transform: translateY(100vh) rotate(720deg); opacity: 0; }
      }
      @keyframes slideDown {
        0% { transform: translateX(-50%) translateY(-20px); opacity: 0; }
        100% { transform: translateX(-50%) translateY(0); opacity: 1; }
      }
      @keyframes pulse {
        0%, 100% { opacity: 1; transform: scale(1); }
        50% { opacity: 0.5; transform: scale(1.2); }
      }
      .app-container {
        padding: 20px;
        padding-left: max(20px, env(safe-area-inset-left));
        padding-right: max(20px, env(safe-area-inset-right));
        padding-top: max(20px, env(safe-area-inset-top));
      }
      @media (max-width: 600px) {
        .app-container {
          padding: 10px;
          padding-left: max(10px, env(safe-area-inset-left));
          padding-right: max(10px, env(safe-area-inset-right));
          padding-top: max(10px, env(safe-area-inset-top));
        }
      }

      .confetti {
        position: fixed;
        width: 10px;
        height: 10px;
        z-index: 9999;
        /* Use a dynamic animation duration via CSS variable */
        animation: confetti var(--confetti-animation-duration) ease-out forwards;
      }

      /* Basic responsive adjustments for inputs and buttons */
      @media (max-width: 480px) {
        input[type="number"]:not(.ff-input), select:not(.ff-input) {
          font-size: 16px !important;
          padding: 12px !important;
        }
        .flex-wrap-sm {
          flex-wrap: wrap;
        }
        .grid-col-sm-3-to-1 { /* For 3-column grids collapsing to 1 */
          grid-template-columns: 1fr !important;
          gap: 8px !important; /* Adjust gap for stacked elements */
        }
        .grid-col-sm-3-to-1 > div {
           grid-column: span 1 / span 1 !important;
           width: 100% !important;
           /* margin-bottom handled by gap */
        }
        /* Adjustments for the HH:MM:SS inputs, ensuring they stack but stay small */
        .hh-mm-ss-input-group > input {
          width: 70px !important; /* Slightly smaller for very small screens */
          padding: 10px 4px !important;
          font-size: 16px !important;
        }
         .hh-mm-ss-input-group {
           justify-content: space-between !important; /* Spread them out a bit */
           gap: 4px !important;
         }
      }
       /* Remove Arrows/Spinners from number input */
      input[type=number]::-webkit-inner-spin-button,
      input[type=number]::-webkit-outer-spin-button {
        -webkit-appearance: none;
        margin: 0;
      }
      input[type=number] {
        -moz-appearance: textfield;
      }
    `}</style>
  );
}
