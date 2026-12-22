import React, { useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import type { CoordinatorDecision, SquadAgentRole } from '../types/trading';
import { Headquarters3D } from './Headquarters3D';
import { SOCIAL_SQUAD_AGENTS, type SocialAgentRole } from '../utils/socialBotSquadEngine';

interface BotOffice3DProps {
  decision: CoordinatorDecision;
  selectedAgentId: SquadAgentRole | null;
  onSelectAgent: (role: SquadAgentRole) => void;
}

export const BotOffice3D: React.FC<BotOffice3DProps> = ({
  decision,
  selectedAgentId,
  onSelectAgent,
}) => {
  const [coordinatorModalWing, setCoordinatorModalWing] = useState<'investment' | 'social' | null>(null);
  const [crossWingNotice, setCrossWingNotice] = useState<string | null>(null);

  return (
    <div className="space-y-3">
      <Headquarters3D
        initialPreset="investment"
        investmentDecision={decision}
        selectedAgentId={selectedAgentId}
        onSelectAgent={({ wing, role }) => {
          if (wing === 'investment') {
            setCrossWingNotice(null);
            onSelectAgent(role as SquadAgentRole);
          } else {
            const soc = SOCIAL_SQUAD_AGENTS[role as SocialAgentRole];
            setCrossWingNotice(
              soc
                ? `Ala Social Studio — ${soc.name}: ${soc.roleTitle}`
                : `Ala Social Studio — Ufficio ${role}`
            );
          }
        }}
        onSelectCoordinator={(wing) => setCoordinatorModalWing(wing)}
        bridgeTriggerKey={
          decision.action === 'OPERARE' || decision.vetoedBy.length > 0
            ? `inv_${decision.id}`
            : undefined
        }
      />

      {crossWingNotice && (
        <div className="rounded-xl bg-[#0A1120] border border-[#59F6DB]/30 px-4 py-2.5 text-xs text-[#59F6DB] flex items-center justify-between gap-2">
          <span>{crossWingNotice}</span>
          <button
            type="button"
            onClick={() => setCrossWingNotice(null)}
            className="text-[#8EA2BF] hover:text-white"
            aria-label="Chiudi avviso"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {coordinatorModalWing && (
        <div className="rounded-xl bg-[#0A1120] border border-[#59F6DB]/40 p-4 text-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-bold text-[#59F6DB] flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-[#59F6DB]" aria-hidden="true" />
              Tavolo Riunioni {coordinatorModalWing === 'investment' ? 'Coordinatore Investment' : 'Coordinatore Social Studio'}
            </span>
            <button
              type="button"
              onClick={() => setCoordinatorModalWing(null)}
              className="text-[#8EA2BF] hover:text-white"
              aria-label="Chiudi sintesi tavolo"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          {coordinatorModalWing === 'investment' ? (
            <p className="text-[#A3B4CD] leading-relaxed">
              Esito attuale su <strong className="text-[#F1F6FF]">{decision.symbol}</strong>:{' '}
              <span className="font-mono font-bold text-[#59F6DB]">{decision.action}</span>{' '}
              ({decision.agreeingCount}/12 favorevoli, confidenza {decision.confidencePct}%).{' '}
              {decision.summaryRationale}
            </p>
          ) : (
            <p className="text-[#A3B4CD] leading-relaxed">
              Tavolo Social Studio (Slot 12:30 CET): coordina i 9 specialisti creativi e verifica il Veto Compliance prima di passare i pacchetti pronti ad Alex.
            </p>
          )}
        </div>
      )}
    </div>
  );
};
