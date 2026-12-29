import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  CheckCircle2,
  Coins,
  Gift,
  History,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { toast } from 'sonner';
import { useMockRepository } from '../../mocks/mockRepository';
import { useAppStore } from '../../store/appStore';
import { loyaltyService } from '../../services/loyaltyService';
import type { LoyaltyReward } from '../../types/domain';
import {
  computePointsSummary,
  getTierProgress,
  getTierRule,
  isTierEligible,
  LOYALTY_TIER_RULES,
  validateRewardRedemption,
} from '../../utils/loyaltyRules';
import { PageHeader } from '../../components/common/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { ProgressBar } from '../../components/ui/Skeleton';
import { Modal } from '../../components/ui/Modal';
import { EmptyState } from '../../components/ui/EmptyState';
import { formatDateTime, formatINR, formatNumberIN } from '../../utils/formatters';

export const CustomerLoyaltyPage: React.FC = () => {
  const currentUser = useAppStore((s) => s.currentUser);
  const { loyaltyRewards, loyaltyTransactions, redeemedRewards } = useMockRepository();

  const customerId = currentUser?.id?.startsWith('cust-') ? currentUser.id : 'cust-01';

  const [confirmReward, setConfirmReward] = useState<LoyaltyReward | null>(null);
  const [redeeming, setRedeeming] = useState(false);

  const summary = useMemo(
    () => computePointsSummary(loyaltyTransactions, customerId),
    [loyaltyTransactions, customerId]
  );
  const progress = useMemo(
    () => getTierProgress(summary.earnedPoints),
    [summary.earnedPoints]
  );
  const currentTierRule = getTierRule(summary.currentTier);

  const myTransactions = useMemo(
    () => loyaltyTransactions.filter((t) => t.customerId === customerId),
    [loyaltyTransactions, customerId]
  );
  const myVouchers = useMemo(
    () => redeemedRewards.filter((v) => v.customerId === customerId),
    [redeemedRewards, customerId]
  );
  const activeRewards = useMemo(
    () => loyaltyRewards.filter((r) => r.active),
    [loyaltyRewards]
  );

  const handleConfirmRedeem = async () => {
    if (!confirmReward) return;
    setRedeeming(true);
    try {
      const voucher = await loyaltyService.redeemReward(confirmReward.id, customerId);
      toast.success(
        `Redeemed "${confirmReward.title}"! Voucher ${voucher.voucherCode} is ready for checkout.`
      );
      setConfirmReward(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to redeem reward.');
    } finally {
      setRedeeming(false);
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        title="Loyalty Points & Rewards"
        subtitle="Earn points on every completed rental, unlock tier benefits, and redeem instant INR trip rewards."
        actions={
          <Link to="/customer/book">
            <Button size="sm" leftIcon={<Gift className="h-4 w-4" />}>
              Book & Earn Points
            </Button>
          </Link>
        }
      />

      {/* Points Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Available Points"
          value={formatNumberIN(summary.availablePoints)}
          accentColor="blue"
          icon={<Coins className="h-5 w-5" />}
          subtitle="Ready to redeem now"
        />
        <StatCard
          title="Total Earned"
          value={formatNumberIN(summary.earnedPoints)}
          accentColor="green"
          icon={<TrendingUp className="h-5 w-5" />}
          subtitle={`${currentTierRule.multiplier}x tier earn rate`}
        />
        <StatCard
          title="Total Redeemed"
          value={formatNumberIN(summary.redeemedPoints)}
          accentColor="amber"
          icon={<Gift className="h-5 w-5" />}
          subtitle={`${myVouchers.length} reward voucher${myVouchers.length === 1 ? '' : 's'}`}
        />
        <StatCard
          title="Membership Tier"
          value={summary.currentTier}
          accentColor="slate"
          icon={<Award className="h-5 w-5" />}
          subtitle={
            progress.nextTier
              ? `${formatNumberIN(progress.pointsToNext)} pts to ${progress.nextTier}`
              : 'Top tier unlocked'
          }
        />
      </div>

      {/* Tier Progress & Membership Benefits */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Membership Tier Progress
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tier promotion is based on lifetime earned points.
              </p>
            </div>
            <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${currentTierRule.badgeClass}`}>
              {summary.currentTier}
            </span>
          </div>

          <ProgressBar
            value={progress.progressPercent}
            color="blue"
            label={
              progress.nextTier
                ? `Progress to ${progress.nextTier} (${formatNumberIN(summary.earnedPoints)} / ${formatNumberIN(progress.nextThreshold || 0)} pts)`
                : 'Maximum Platinum Tier Reached'
            }
          />

          <p className="text-xs text-slate-600 dark:text-slate-300">
            {progress.nextTier ? (
              <>
                Earn <strong>{formatNumberIN(progress.pointsToNext)}</strong> more points from completed rentals to unlock{' '}
                <strong>{progress.nextTier}</strong> benefits.
              </>
            ) : (
              'You have unlocked all Platinum tier perks and the 2.0x points multiplier.'
            )}
          </p>

          <div className="grid grid-cols-4 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-center">
            {LOYALTY_TIER_RULES.map((rule) => {
              const active = rule.tier === summary.currentTier;
              const unlocked = summary.earnedPoints >= rule.minPoints;
              return (
                <div
                  key={rule.tier}
                  className={`p-2 rounded-xl border text-[11px] ${
                    active
                      ? 'border-[#2563EB] bg-blue-50/60 dark:bg-blue-950/30 font-bold text-[#2563EB]'
                      : unlocked
                        ? 'border-emerald-200 dark:border-emerald-900/50 text-emerald-700 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-800 text-slate-400'
                  }`}
                >
                  <p>{rule.tier}</p>
                  <p className="text-[10px]">{formatNumberIN(rule.minPoints)}+</p>
                </div>
              );
            })}
          </div>
        </Card>

        <Card className="lg:col-span-7 space-y-4">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#F59E0B]" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Membership Benefits
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {LOYALTY_TIER_RULES.map((rule) => {
              const isCurrent = rule.tier === summary.currentTier;
              return (
                <div
                  key={rule.tier}
                  className={`p-3.5 rounded-xl border space-y-2 ${
                    isCurrent
                      ? 'border-[#2563EB] bg-blue-50/40 dark:bg-blue-950/20'
                      : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${rule.badgeClass}`}>
                      {rule.label}
                    </span>
                    {isCurrent && (
                      <span className="text-[10px] font-bold uppercase text-[#2563EB]">Current</span>
                    )}
                  </div>
                  <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                    {rule.benefits.map((b) => (
                      <li key={b} className="flex items-start gap-1.5">
                        <CheckCircle2 className="h-3.5 w-3.5 text-[#16A34A] shrink-0 mt-0.5" />
                        <span>{b}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* Available Rewards Cards */}
      <section className="space-y-4" aria-labelledby="available-rewards-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="available-rewards-heading" className="text-lg font-bold text-slate-900 dark:text-white">
            Available Rewards ({activeRewards.length})
          </h2>
          <span className="text-xs text-slate-500">
            Available Balance: <strong className="text-[#2563EB]">{formatNumberIN(summary.availablePoints)} pts</strong>
          </span>
        </div>

        {activeRewards.length === 0 ? (
          <EmptyState
            icon={<Gift className="h-6 w-6" />}
            title="No rewards available right now"
            description="Check back soon for new loyalty point redemption options."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {activeRewards.map((reward) => {
              const check = validateRewardRedemption(
                reward,
                summary.availablePoints,
                summary.currentTier
              );
              const tierOk = isTierEligible(summary.currentTier, reward.minTier);
              const pointsOk = summary.availablePoints >= reward.pointsCost;

              return (
                <Card key={reward.id} className="flex flex-col justify-between gap-4">
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-[#2563EB] text-xs font-extrabold">
                        {reward.badge}
                      </span>
                      <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                        {formatNumberIN(reward.pointsCost)} pts
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">{reward.title}</h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {reward.description}
                    </p>
                    <div className="text-[11px] text-slate-500 space-y-0.5">
                      <p>Min Booking: {formatINR(reward.minBookingAmount)}</p>
                      <p>Min Tier: {reward.minTier}</p>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Button
                      type="button"
                      size="sm"
                      className="w-full"
                      disabled={!check.ok}
                      aria-label={`Redeem ${reward.title}`}
                      onClick={() => setConfirmReward(reward)}
                    >
                      {!tierOk
                        ? `Requires ${reward.minTier}`
                        : !pointsOk
                          ? `Need ${formatNumberIN(reward.pointsCost - summary.availablePoints)} more pts`
                          : `Redeem (${formatNumberIN(reward.pointsCost)} pts)`}
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Redeemed Reward Vouchers + Points Transaction History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-5 space-y-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white">
            My Redeemed Vouchers ({myVouchers.length})
          </h2>

          {myVouchers.length === 0 ? (
            <EmptyState
              icon={<Gift className="h-6 w-6" />}
              title="No redeemed vouchers yet"
              description="Redeem your loyalty points above to unlock instant checkout discount vouchers."
            />
          ) : (
            <div className="space-y-3">
              {myVouchers.map((v) => (
                <div
                  key={v.id}
                  className="p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-extrabold text-[#2563EB]">{v.voucherCode}</span>
                    <StatusBadge status={v.status} />
                  </div>
                  <p className="font-bold text-slate-900 dark:text-white">{v.rewardTitle}</p>
                  <p className="text-slate-500">
                    Min booking {formatINR(v.minBookingAmount)} • Spent {formatNumberIN(v.pointsSpent)} pts
                  </p>
                  {v.status === 'AVAILABLE' ? (
                    <Link to={`/customer/book?reward=${encodeURIComponent(v.voucherCode)}`} className="block pt-1">
                      <Button size="sm" variant="outline" className="w-full">
                        Use in Booking Checkout
                      </Button>
                    </Link>
                  ) : (
                    <p className="text-[11px] text-slate-400">
                      Applied on {v.usedBookingRef || 'completed booking'}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="lg:col-span-7 space-y-4">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-[#2563EB]" />
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Points Transaction History ({myTransactions.length})
            </h2>
          </div>

          {myTransactions.length === 0 ? (
            <EmptyState
              icon={<Coins className="h-6 w-6" />}
              title="No loyalty point activity yet"
              description="Complete a vehicle rental to earn your first DriveSphere loyalty points."
            />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {myTransactions.map((txn) => {
                const isCredit = txn.type === 'EARNED' || txn.type === 'BONUS';
                return (
                  <div
                    key={txn.id}
                    className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusBadge status={txn.type} />
                        <span className="font-bold text-slate-900 dark:text-white">{txn.title}</span>
                      </div>
                      <p className="text-slate-500 dark:text-slate-400">{txn.description}</p>
                      <p className="text-[11px] text-slate-400">{formatDateTime(txn.createdAt)}</p>
                    </div>
                    <span
                      className={`text-sm font-extrabold tabular-nums shrink-0 ${
                        isCredit ? 'text-[#16A34A]' : 'text-[#DC2626]'
                      }`}
                    >
                      {isCredit ? '+' : '-'}
                      {formatNumberIN(txn.points)} pts
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {/* Redemption Confirmation Modal */}
      <Modal
        open={Boolean(confirmReward)}
        onClose={() => setConfirmReward(null)}
        title="Confirm Reward Redemption"
        subtitle={confirmReward?.title}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirmReward(null)} disabled={redeeming}>
              Cancel
            </Button>
            <Button loading={redeeming} onClick={() => void handleConfirmRedeem()}>
              Confirm Redemption
            </Button>
          </>
        }
      >
        {confirmReward && (
          <div className="space-y-3 text-sm">
            <p className="text-xs text-slate-600 dark:text-slate-300">{confirmReward.description}</p>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900 space-y-2 text-xs">
              <div className="flex justify-between">
                <span>Current Available Points</span>
                <span className="font-bold tabular-nums">{formatNumberIN(summary.availablePoints)} pts</span>
              </div>
              <div className="flex justify-between text-[#DC2626]">
                <span>Points to Redeem</span>
                <span className="font-bold tabular-nums">-{formatNumberIN(confirmReward.pointsCost)} pts</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-200 dark:border-slate-800 font-bold text-slate-900 dark:text-white">
                <span>Remaining Balance</span>
                <span className="tabular-nums text-[#2563EB]">
                  {formatNumberIN(Math.max(0, summary.availablePoints - confirmReward.pointsCost))} pts
                </span>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
