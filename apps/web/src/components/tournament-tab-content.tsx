'use client';

import Link from 'next/link';
import { BracketView, StandingsTable } from '@/components/bracket-view';
import { BracketPredictionsPanel } from '@/components/bracket-predictions-panel';
import { MatchEntryBoard } from '@/components/match-entry-board';
import { ParticipantsPanel } from '@/components/participants-panel';
import {
  AllPlayersView,
  PlayersByTeamView,
} from '@/components/players-directory-view';
import { PlayerPerformanceTable } from '@/components/tournament-performance-view';
import { TeamRostersView } from '@/components/team-rosters-view';
import { TournamentMatchesView } from '@/components/tournament-matches-view';
import { TournamentOverviewSection } from '@/components/tournament-overview-section';
import { TournamentStatsSection } from '@/components/tournament-performance-view';
import { TeamRosterPanel } from '@/components/team-roster-panel';
import { TournamentVenuePanel } from '@/components/tournament-venue-panel';
import { TournamentSettingsPanel } from '@/components/tournament-settings-panel';
import { PlayersPerTeamSetting } from '@/components/players-per-team-setting';
import { TournamentMediaPanel } from '@/components/tournament-media-panel';
import { TournamentToolsPanel } from '@/components/tournament-tools-panel';
import { SymmetricalBracket } from '@/components/symmetrical-bracket/symmetrical-bracket';
import { ScheduleTab } from '@/components/schedule/schedule-tab';
import { RegistrationsTab } from '@/components/registrations/registrations-tab';
import { StandingsSettingsPanel } from '@/components/standings/standings-settings-panel';
import { RegistrationSettingsPanel } from '@/components/registrations/registration-settings-panel';
import { BrandingPanel } from '@/components/sharing/branding-panel';
import { SharingPanel } from '@/components/sharing/sharing-panel';
import { IntegrationsPanel } from '@/components/developer/integrations-panel';
import { DangerZonePanel } from '@/components/settings/danger-zone-panel';
import type { MainTab } from '@/lib/tournament-nav';
import { hasKnockoutPhase, knockoutMatches } from '@/lib/tournament-stats';
import type { Tournament } from '@/lib/types';
import {
  profileForGameName,
  type ShareCardPayload,
  type TournamentMvpRow,
} from '@bracket/shared';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api } from '@/lib/api';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

const EVENT_FORMATS = new Set([
  'TIME_TRIAL',
  'SINGLE_RACE',
  'GRAND_PRIX',
  'LEADERBOARD',
]);

type ManageExtras = {
  token: string;
  slug: string;
  eventKey: string;
  setEventKey: (v: string) => void;
  eventValues: Record<string, string>;
  setEventValues: React.Dispatch<React.SetStateAction<Record<string, string>>>;
  onSaveEvent: () => void;
  eventPending: boolean;
  onSharePrematch: (matchId: string) => void;
  onShareResult: (matchId: string) => void;
  onShareCard: (matchId: string) => void;
};

export function TournamentTabContent({
  tournament,
  tab,
  sub,
  mode,
  basePath,
  mvpRows,
  token,
  userId,
  onCheckInSelf,
  manage,
}: {
  tournament: Tournament;
  tab: MainTab;
  sub: string;
  mode: 'public' | 'manage';
  basePath: string;
  mvpRows: TournamentMvpRow[];
  token?: string;
  userId?: string;
  onCheckInSelf?: () => void;
  manage?: ManageExtras;
}) {
  const settings = tournament.settings as
    | {
        enableMvp?: boolean;
        showStandings?: boolean;
        showAnnouncementTab?: boolean;
        hideBracketPreviewPublic?: boolean;
      }
    | undefined;

  const showMvp = settings?.enableMvp !== false;
  const showStandings = settings?.showStandings !== false;
  const showAnnouncements = settings?.showAnnouncementTab !== false;
  const hasKnockout = hasKnockoutPhase(tournament);
  const entryToken =
    mode === 'manage' && manage?.token ? manage.token : token;
  const canEnterResults =
    !!tournament.canManage &&
    !!entryToken &&
    !!tournament.format &&
    !EVENT_FORMATS.has(tournament.format);

  switch (tab) {
    case 'overview':
      return (
        <div className="space-y-8">
          <TournamentOverviewSection
            tournament={tournament}
            mvpRows={mvpRows}
            basePath={basePath}
            showStandings={showStandings}
            showAnnouncements={showAnnouncements}
          />
          {token && (
            <BracketPredictionsPanel tournament={tournament} token={token} />
          )}
        </div>
      );

    case 'teams':
      if (sub === 'rosters') {
        return <TeamRostersView tournament={tournament} />;
      }
      if (sub === 'team-settings' && mode === 'manage' && token) {
        return (
          <div className="space-y-8">
            <PlayersPerTeamSetting tournament={tournament} token={token} />
            <section>
              <h2 className="font-display text-lg font-semibold">
                Hosting & venue
              </h2>
              <div className="mt-3">
                <TournamentVenuePanel
                  tournament={tournament}
                  token={token}
                  embedded
                />
              </div>
            </section>
            <section>
              <h2 className="font-display text-lg font-semibold">
                Rosters & images
              </h2>
              <div className="mt-3">
                <TeamRosterPanel
                  tournament={tournament}
                  token={token}
                  embedded
                />
              </div>
            </section>
          </div>
        );
      }
      return (
        <ParticipantsPanel
          tournament={tournament}
          token={token}
          canManage={tournament.canManage}
          slug={tournament.slug}
          userId={userId}
          onCheckInSelf={onCheckInSelf}
        />
      );

    case 'players':
      switch (sub) {
        case 'by-team':
          return <PlayersByTeamView tournament={tournament} />;
        case 'performance':
          return (
            <PlayerPerformanceTable
              rows={showMvp ? mvpRows : []}
              tournament={tournament}
              isCoc={profileForGameName(tournament.game?.name ?? '')?.matchEntry === 'coc-war'}
            />
          );
        case 'edit':
          if (mode === 'manage' && token) {
            return (
              <TeamRosterPanel
                tournament={tournament}
                token={token}
                embedded
              />
            );
          }
          return <AllPlayersView tournament={tournament} />;
        case 'all':
        default:
          return <AllPlayersView tournament={tournament} />;
      }

    case 'bracket':
      if (tournament.previewHidden && mode === 'public') {
        return (
          <p className="gaming-card rounded-xl border-dashed p-6 text-[var(--color-muted)]">
            Bracket preview is hidden for the public until the host reveals it.
          </p>
        );
      }
      if (sub === 'knockout' && hasKnockout) {
        const ko = knockoutMatches(tournament);
        if (!ko.length) {
          return (
            <p className="text-sm text-[var(--color-muted)]">
              Knockout stage not started yet.
            </p>
          );
        }
        return (
          <div className="space-y-8">
            <SymmetricalBracket
              tournament={{
                ...tournament,
                matches: ko,
                format:
                  tournament.format === 'GROUPS_KNOCKOUT'
                    ? 'SINGLE_ELIMINATION'
                    : tournament.format,
              }}
            />
            <section>
              <h3 className="font-display text-lg font-semibold">
                Knockout matches
              </h3>
              <div className="mt-3">
                <TournamentMatchesView
                  tournament={tournament}
                  knockoutOnly
                  token={entryToken}
                  slug={tournament.slug}
                  canEnterResults={canEnterResults}
                />
              </div>
            </section>
          </div>
        );
      }
      return <BracketView tournament={tournament} />;

    case 'matches': {
      const scheduleView = (
        <TournamentMatchesView
          tournament={tournament}
          token={entryToken}
          slug={tournament.slug}
          canEnterResults={canEnterResults}
        />
      );

      if (mode === 'manage' && manage?.token && canEnterResults) {
        return (
          <div className="space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-semibold">
                  Enter match results
                </h2>
                <p className="text-sm text-[var(--color-muted)]">
                  Click a match to open its result form below.
                </p>
              </div>
              <ResetScoresButton
                tournamentId={tournament.id}
                slug={tournament.slug}
                token={manage.token}
              />
            </div>

            {tournament.format && EVENT_FORMATS.has(tournament.format) && (
              <EventResultsForm tournament={tournament} manage={manage} />
            )}

            <MatchEntryBoard
              tournament={tournament}
              token={manage.token}
              slug={manage.slug}
              defaultFilter="pending"
              onSharePrematch={manage.onSharePrematch}
              onShareResult={manage.onShareResult}
              onShareCard={manage.onShareCard}
            />
          </div>
        );
      }

      if (canEnterResults && entryToken) {
        return (
          <div className="space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-semibold">
                  Enter match results
                </h2>
                <p className="text-sm text-[var(--color-muted)]">
                  Click a match to open its result form below. TBD slots cannot
                  be scored yet.
                </p>
              </div>
              <ResetScoresButton
                tournamentId={tournament.id}
                slug={tournament.slug}
                token={entryToken}
              />
            </div>
            {scheduleView}
          </div>
        );
      }

      if (tournament.canManage && !entryToken) {
        return (
          <div className="space-y-4">
            <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-900">
              <Link href="/login" className="font-semibold underline">
                Log in
              </Link>{' '}
              as the tournament host to enter match results on this page.
            </p>
            {scheduleView}
          </div>
        );
      }

      return scheduleView;
    }

    case 'schedule':
      return (
        <ScheduleTab
          tournament={tournament}
          token={entryToken}
          mode={mode}
          sub={sub || 'calendar'}
        />
      );

    case 'registrations':
      if (mode !== 'manage' || !token || !tournament.canManage) return null;
      return (
        <RegistrationsTab
          tournament={tournament}
          token={token}
          mode={mode}
          sub={sub || 'pending'}
        />
      );

    case 'standings':
      if (!showStandings) {
        return (
          <p className="text-sm text-[var(--color-muted)]">
            Standings are hidden for this tournament.
          </p>
        );
      }
      return <StandingsTable tournament={tournament} />;

    case 'stats':
      return (
        <TournamentStatsSection
          tournament={tournament}
          mvpRows={showMvp ? mvpRows : []}
          sub={sub || 'teams'}
        />
      );

    case 'settings':
      if (mode !== 'manage' || !token || !tournament.canManage) {
        return null;
      }
      switch (sub) {
        case 'rosters':
          return (
            <TeamRosterPanel tournament={tournament} token={token} embedded />
          );
        case 'tournament':
          return tournament.isOwner ? (
            <TournamentSettingsPanel
              tournament={tournament}
              token={token}
              embedded
            />
          ) : null;
        case 'media':
          return tournament.isOwner ? (
            <TournamentMediaPanel tournament={tournament} token={token} />
          ) : null;
        case 'standings':
          return tournament.isOwner ? (
            <StandingsSettingsPanel
              tournament={tournament}
              token={token}
              mode={mode}
              sub={sub}
            />
          ) : null;
        case 'registration':
          return tournament.isOwner ? (
            <RegistrationSettingsPanel
              tournament={tournament}
              token={token}
              mode={mode}
              sub={sub}
            />
          ) : null;
        case 'branding':
          return tournament.isOwner ? (
            <BrandingPanel
              tournament={tournament}
              token={token}
              mode={mode}
              sub={sub}
            />
          ) : null;
        case 'sharing':
          return tournament.isOwner ? (
            <SharingPanel
              tournament={tournament}
              token={token}
              mode={mode}
              sub={sub}
            />
          ) : null;
        case 'integrations':
          return tournament.isOwner ? (
            <IntegrationsPanel
              tournament={tournament}
              token={token}
              mode={mode}
              sub={sub}
            />
          ) : null;
        case 'danger':
          return tournament.isOwner ? (
            <DangerZonePanel
              tournament={tournament}
              token={token}
              mode={mode}
              sub={sub}
            />
          ) : null;
        case 'tools':
          return (
            <TournamentToolsPanel
              tournament={tournament}
              token={token}
              embedded
            />
          );
        case 'venue':
        default:
          return (
            <TournamentVenuePanel
              tournament={tournament}
              token={token}
              embedded
            />
          );
      }

    default:
      return null;
  }
}

function EventResultsForm({
  tournament,
  manage,
}: {
  tournament: Tournament;
  manage: ManageExtras;
}) {
  return (
    <div className="panel-card space-y-4 rounded-xl p-4">
      <div>
        <Label>Event</Label>
        <select
          className="panel-card field-select mt-1"
          value={manage.eventKey}
          onChange={(e) => manage.setEventKey(e.target.value)}
        >
          {[
            ...new Map(
              (tournament.eventResults ?? []).map((r) => [
                r.eventKey,
                r.eventLabel,
              ]),
            ),
          ].map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-2">
        {(tournament.eventResults ?? [])
          .filter((r) => r.eventKey === manage.eventKey)
          .map((r) => (
            <div key={r.id} className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
              <span className="min-w-0 text-sm font-medium sm:w-40 sm:shrink-0">
                {r.team.name}
              </span>
              <Input
                type="number"
                min={0}
                step="any"
                value={manage.eventValues[r.teamId] ?? ''}
                onChange={(e) =>
                  manage.setEventValues((prev) => ({
                    ...prev,
                    [r.teamId]: e.target.value,
                  }))
                }
              />
            </div>
          ))}
      </div>
      <Button disabled={manage.eventPending} onClick={manage.onSaveEvent}>
        Save event results
      </Button>
    </div>
  );
}

function ResetScoresButton({
  tournamentId,
  slug,
  token,
}: {
  tournamentId: string;
  slug: string;
  token: string;
}) {
  const qc = useQueryClient();
  const [error, setError] = useState('');
  const reset = useMutation({
    mutationFn: () =>
      api(`/tournaments/${tournamentId}/reset-scores`, {
        method: 'POST',
        token,
      }),
    onSuccess: async () => {
      setError('');
      await qc.invalidateQueries({ queryKey: ['tournament', slug] });
    },
    onError: (err: Error) => setError(err.message),
  });

  return (
    <div className="space-y-1">
      <Button
        variant="danger"
        size="sm"
        type="button"
        disabled={reset.isPending}
        onClick={() => {
          if (
            confirm(
              'Reset all scores and start this tournament from the beginning? Teams and the bracket stay. Results, winners, and standings are cleared.',
            )
          ) {
            reset.mutate();
          }
        }}
      >
        {reset.isPending ? 'Resetting…' : 'Reset scores'}
      </Button>
      {error && <p className="text-xs text-red-700">{error}</p>}
    </div>
  );
}
