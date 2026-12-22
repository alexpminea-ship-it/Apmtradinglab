import React, { useMemo, useState } from 'react';
import { CheckCircle2, ShieldCheck, X } from 'lucide-react';
import {
  SOCIAL_SQUAD_AGENTS,
  type SocialAgentRole,
  type SocialDebateLog,
} from '../utils/socialBotSquadEngine';
import { Headquarters3D } from './Headquarters3D';

interface ContentStudio3DProps {
  debateLog: SocialDebateLog[];
  onSelectAgent?: (role: SocialAgentRole) => void;
  selectedAgent?: SocialAgentRole | null;
}

export const ContentStudio3D: React.FC<ContentStudio3DProps> = ({
  debateLog,
  onSelectAgent,
  selectedAgent,
}) => {
  const [coordinatorModalOpen, setCoordinatorModalOpen] = useState(false);

  const activeAgentMeta = useMemo(() => {
    if (!selectedAgent || !SOCIAL_SQUAD_AGENTS[selectedAgent]) {
      return SOCIAL_SQUAD_AGENTS.SOCIAL_COORDINATOR;
    }
    return SOCIAL_SQUAD_AGENTS[selectedAgent];
  }, [selectedAgent]);

  const latestAgentLog = useMemo(() => {
    if (!selectedAgent) return debateLog[debateLog.length - 1];
    return (
      debateLog.find((d) => d.agentRole === selectedAgent) ??
      debateLog[debateLog.length - 1]
    );
  }, [debateLog, selectedAgent]);

  return (
    <div className="space-y-3">
      <Headquarters3D
        initialPreset="social"
        socialDebate={debateLog}
        selectedAgentId={selectedAgent ?? 'SOCIAL_COORDINATOR'}
        onSelectAgent={({ wing, role }) => {
          if (wing === 'social' && role in SOCIAL_SQUAD_AGENTS) {
            onSelectAgent?.(role as SocialAgentRole);
          }
        }}
        onSelectCoordinator={() => setCoordinatorModalOpen(true)}
        bridgeTriggerKey={
          debateLog.length > 0
            ? `soc_${debateLog[0]?.timestampIso ?? ''}`
            : undefined
        }
      />

      <div className="rounded-xl bg-[#0A1120] border border-[#59F6DB]/25 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-[#F1F6FF]">Ufficio Attivo:</span>
          <span className="text-[#59F6DB] font-mono font-bold">
            {activeAgentMeta.name}
          </span>
          <span className="text-[#8EA2BF]">· {activeAgentMeta.roleTitle}</span>
        </div>

        <div className="flex items-center gap-3 text-[11px] font-mono">
          <span className="inline-flex items-center gap-1 text-[#4ADE80]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Compliance Veto Attivo
          </span>
          <span className="inline-flex items-center gap-1 text-[#59F6DB]">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            Slot 12:30 CET
          </span>
        </div>
      </div>

      {coordinatorModalOpen && (
        <div className="rounded-xl bg-[#0A1120] border border-[#59F6DB]/40 p-4 text-xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-bold text-[#59F6DB]">
              Tavolo Riunioni Coordinatore Social (Slot 12:30 CET)
            </span>
            <button
              type="button"
              onClick={() => setCoordinatorModalOpen(false)}
              className="text-[#8EA2BF] hover:text-white"
              aria-label="Chiudi dettaglio tavolo"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
          <p className="text-[#A3B4CD] leading-relaxed">
            {latestAgentLog
              ? `${SOCIAL_SQUAD_AGENTS[latestAgentLog.agentRole].name} (${latestAgentLog.opinion}): ${latestAgentLog.message}`
              : 'Seleziona o genera un pacchetto per visualizzare la sintesi della riunione dei 9 bot social.'}
          </p>
        </div>
      )}
    </div>
  );
};
