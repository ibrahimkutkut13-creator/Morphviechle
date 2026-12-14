import React from 'react';
import {
  type CourierProfileState,
  type DeliveryGrade,
  type DeliveryReceipt,
  getCourierVehicleSpec,
} from '../game/deliveryMode';

interface DeliveryReceiptModalProps {
  receipt: DeliveryReceipt;
  profile: CourierProfileState;
  onNextContract: () => void;
  onRunAgain: () => void;
  onOpenGarage: () => void;
}

function formatReceiptTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const tenths = Math.floor((sec % 1) * 10);
  return `${m}:${String(s).padStart(2, '0')}.${tenths}`;
}

function getGradeTheme(grade: DeliveryGrade): {
  bg: string;
  fg: string;
  label: string;
} {
  switch (grade) {
    case 'S':
      return { bg: '#f4be37', fg: '#171c24', label: 'Flawless S-Rank' };
    case 'A':
      return { bg: '#1f9d68', fg: '#fffdf8', label: 'Crisp Delivery' };
    case 'B':
      return { bg: '#1fa3b8', fg: '#fffdf8', label: 'Solid Drop-Off' };
    case 'C':
      return { bg: '#4f5d70', fg: '#fffdf8', label: 'Delivered' };
    case 'D':
      return { bg: '#7b6d62', fg: '#fffdf8', label: 'Safe Arrival' };
  }
}

export const DeliveryReceiptModal: React.FC<DeliveryReceiptModalProps> = ({
  receipt,
  profile,
  onNextContract,
  onRunAgain,
  onOpenGarage,
}) => {
  const gradeTheme = getGradeTheme(receipt.grade);
  const vehicle = getCourierVehicleSpec(receipt.vehicleId);

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-6"
      style={{ backgroundColor: 'rgba(17, 22, 30, 0.54)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="delivery-receipt-heading"
      data-testid="delivery-receipt-modal"
    >
      <div className="kaze-paper kaze-scroll w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-2xl p-5 sm:p-6 relative">
        {/* Header with Hanko-inspired Rank Stamp */}
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="text-xs font-bold text-[#606a78]">
              Waybill · {vehicle.name}
            </div>
            <h2
              id="delivery-receipt-heading"
              className="font-display mt-0.5 text-2xl sm:text-3xl font-extrabold text-[#171c24] leading-tight"
            >
              {receipt.destinationName}
            </h2>
            <p className="mt-1 text-xs font-semibold text-[#556070]">
              {receipt.cargoLabel} · {receipt.weatherLabel} · {gradeTheme.label}
            </p>
          </div>

          <div
            data-testid="receipt-grade"
            className="shrink-0 w-16 h-16 rounded-xl flex flex-col items-center justify-center -rotate-3"
            style={{
              backgroundColor: gradeTheme.bg,
              color: gradeTheme.fg,
              border: '2px solid #171c24',
              boxShadow: '0 3px 0 #171c24',
            }}
          >
            <span className="text-[9px] font-extrabold uppercase tracking-wider opacity-85 leading-none">
              Rank
            </span>
            <span className="font-display text-3xl font-extrabold leading-none mt-0.5">
              {receipt.grade}
            </span>
          </div>
        </div>

        {/* 3-Column Run Telemetry */}
        <div className="mt-4 grid grid-cols-3 gap-2.5 rounded-xl p-3.5 kaze-paper-tray tabular-nums">
          <div>
            <div className="text-[11px] font-bold text-[#606a78]">Time</div>
            <div className="font-display mt-0.5 text-lg font-extrabold text-[#171c24]">
              {formatReceiptTime(receipt.elapsedTimeSec)}
            </div>
            <div className="text-[10.5px] font-semibold text-[#606a78]">
              Par {formatReceiptTime(receipt.parTimeSec)}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-bold text-[#606a78]">Condition</div>
            <div className="font-display mt-0.5 text-lg font-extrabold text-[#171c24]">
              {receipt.finalCondition}%
            </div>
            <div className="text-[10.5px] font-semibold text-[#606a78]">
              {receipt.impactCount === 0
                ? 'Zero bumps'
                : `${receipt.impactCount} ${receipt.impactCount === 1 ? 'bump' : 'bumps'}`}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-bold text-[#606a78]">Express 2×</div>
            <div
              className={`font-display mt-0.5 text-lg font-extrabold ${
                receipt.expressMet
                  ? 'text-[#b56d07]'
                  : receipt.expressEnabled
                    ? 'text-[#737c8a]'
                    : 'text-[#556070]'
              }`}
            >
              {receipt.expressMet ? 'Hit!' : receipt.expressEnabled ? 'Missed' : 'Off'}
            </div>
            <div className="text-[10.5px] font-semibold text-[#606a78]">
              {receipt.expressMet
                ? '2× Cash'
                : receipt.expressEnabled
                  ? 'Forfeited'
                  : 'Standard'}
            </div>
          </div>
        </div>

        {/* Contract Objective Verdict Card (Required vs Your Run) */}
        <div
          data-testid="receipt-requirement-card"
          data-requirement-status={receipt.requirementStatus}
          className="mt-3 rounded-xl px-3.5 py-2.5"
          style={{
            backgroundColor:
              receipt.requirementStatus === 'met'
                ? '#e7f8ef'
                : receipt.requirementStatus === 'missed'
                  ? '#fdeceb'
                  : '#f2ece0',
            border: `1.5px solid ${
              receipt.requirementStatus === 'met'
                ? '#1f9d68'
                : receipt.requirementStatus === 'missed'
                  ? '#d94b3d'
                  : '#cfc3ae'
            }`,
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#394352]">
              Contract Rule · {receipt.requirementTitle}
            </span>
            <span
              data-testid="receipt-requirement-badge"
              className="px-1.5 py-0.5 rounded text-[10px] font-extrabold uppercase leading-none"
              style={{
                backgroundColor:
                  receipt.requirementStatus === 'met'
                    ? '#1f9d68'
                    : receipt.requirementStatus === 'missed'
                      ? '#d94b3d'
                      : '#5c6675',
                color: '#fffdf8',
              }}
            >
              {receipt.requirementStatus === 'met'
                ? 'MET'
                : receipt.requirementStatus === 'missed'
                  ? 'MISSED'
                  : 'OPEN'}
            </span>
          </div>
          <div className="mt-1.5 grid grid-cols-1 gap-0.5 text-[11px]">
            <div className="text-[#525d6d]">
              <span className="font-bold text-[#171c24]">Required: </span>
              {receipt.requirementRuleSummary}
            </div>
            <div className="text-[#394352]">
              <span className="font-bold text-[#171c24]">Your Run: </span>
              {receipt.requirementResultText}
            </div>
          </div>
        </div>

        {/* Itemized Waybill Ledger */}
        <div className="mt-4 pt-3.5 border-t-2 border-dashed border-[#cfc3ae] space-y-1.5 text-xs tabular-nums">
          <div className="flex justify-between text-[#4c5666]">
            <span>Contract Base Pay</span>
            <span className="font-bold text-[#171c24]">+${receipt.basePay}</span>
          </div>
          <div className="flex justify-between text-[#4c5666]">
            <span>Speed Bonus</span>
            <span className="font-bold text-[#171c24]">+${receipt.timeBonus}</span>
          </div>
          <div className="flex justify-between text-[#4c5666]">
            <span>Cargo Care Bonus</span>
            <span className="font-bold text-[#171c24]">+${receipt.conditionBonus}</span>
          </div>
          {receipt.requirementKind !== 'relaxed' && (
            <div
              data-testid="receipt-requirement-bonus"
              className={`flex justify-between ${
                receipt.requirementStatus === 'met' ? 'text-[#167a4f]' : 'text-[#b54033]'
              }`}
            >
              <span>Contract Rule ({receipt.requirementTitle})</span>
              <span className="font-extrabold">
                {receipt.requirementStatus === 'met'
                  ? `+$${receipt.requirementBonus}`
                  : '$0 (Missed)'}
              </span>
            </div>
          )}
          {receipt.flowBonusCash > 0 && (
            <div
              data-testid="receipt-flow-bonus"
              className="flex justify-between text-[#137c8f]"
            >
              <span>
                Clean-Streak Flow
                {receipt.peakFlowTier > 0 ? ` (T${receipt.peakFlowTier} · ${receipt.longestCleanStreakSec.toFixed(0)}s)` : ''}
              </span>
              <span className="font-bold">+${receipt.flowBonusCash}</span>
            </div>
          )}
          {receipt.bonusCashTips > 0 && (
            <div className="flex justify-between text-[#167a4f]">
              <span>Pickup Tips &amp; Vaults</span>
              <span className="font-bold">+${receipt.bonusCashTips}</span>
            </div>
          )}
          {receipt.expressEnabled && (
            <div className="flex justify-between text-[#a36606]">
              <span>Express Guarantee (2×)</span>
              <span className="font-extrabold">
                {receipt.expressMet ? `+$${receipt.expressBonus}` : '$0 (Forfeited)'}
              </span>
            </div>
          )}

          <div className="pt-2.5 mt-2 border-t-[1.5px] border-[#171c24] flex items-baseline justify-between">
            <span className="font-display text-sm font-extrabold text-[#171c24]">
              Total Earned
            </span>
            <span
              data-testid="receipt-total-cash"
              className="font-display text-2xl font-extrabold text-[#171c24]"
            >
              +${receipt.totalCash.toLocaleString()}
            </span>
          </div>
        </div>

        {/* Sunburst Seal Reward */}
        {receipt.sunburstSealsEarned > 0 && (
          <div
            data-testid="receipt-seals-banner"
            className="mt-3 rounded-xl px-3.5 py-2.5 flex items-center justify-between"
            style={{
              backgroundColor: '#fef2cd',
              border: '1.5px solid #171c24',
            }}
          >
            <div className="text-xs font-extrabold text-[#171c24]">
              {receipt.grade === 'S' && receipt.vaultSealsFound > 0
                ? '★ S-Rank + Vault Seals'
                : receipt.vaultSealsFound > 0
                  ? '★ Vault Seal Found'
                  : '★ S-Rank Sunburst Seal'}
            </div>
            <div className="font-display text-sm font-extrabold text-[#b56d07] tabular-nums">
              +{receipt.sunburstSealsEarned}{' '}
              {receipt.sunburstSealsEarned === 1 ? 'Seal' : 'Seals'}
            </div>
          </div>
        )}

        {/* Wallet Footer */}
        <div className="mt-3 flex items-center justify-between text-xs font-bold text-[#556070] tabular-nums">
          <span>Wallet: ${profile.cash.toLocaleString()}</span>
          <span className="text-[#b56d07]">★ {profile.sunburstSeals} Seals</span>
        </div>

        {/* CTAs */}
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            data-start="true"
            data-testid="receipt-next-contract-btn"
            onClick={onNextContract}
            className="kaze-btn-primary flex-1 px-4 py-2.5 rounded-xl font-display text-sm font-extrabold cursor-pointer whitespace-nowrap"
          >
            Next Contract →
          </button>
          <button
            type="button"
            data-testid="receipt-run-again-btn"
            onClick={onRunAgain}
            className="kaze-btn-paper px-4 py-2.5 rounded-xl text-xs font-extrabold cursor-pointer whitespace-nowrap"
          >
            Run Again
          </button>
          <button
            type="button"
            data-testid="receipt-garage-btn"
            onClick={onOpenGarage}
            className="kaze-btn-paper px-4 py-2.5 rounded-xl text-xs font-extrabold cursor-pointer whitespace-nowrap"
          >
            Garage
          </button>
        </div>
      </div>
    </div>
  );
};
