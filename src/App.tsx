/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy, useState } from 'react';
import { MainMenu } from './components/MainMenu';
import { Player, GameConfig, LPRPlayer, LaPeorRespuestaConfig } from './types';
import { sessionRecovery } from './services/sessionRecovery';
import { BackendConnectingModal } from './components/common/BackendConnectingModal';
import { ConnectionStatusBanner } from './components/common/ConnectionStatusBanner';

function lazyWithRetry<T extends React.ComponentType<any>>(
  label: string,
  loader: () => Promise<{ default: T }>
) {
  return lazy(async () => {
    try {
      return await loader();
    } catch (firstError) {
      console.warn(`[FAM2PLAY] Retrying lazy load for ${label}...`, firstError);
      await new Promise((resolve) => setTimeout(resolve, 350));
      try {
        return await loader();
      } catch (secondError) {
        console.error(`[FAM2PLAY] Failed to load module ${label}:`, secondError);
        throw secondError;
      }
    }
  });
}

interface GameErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

interface GameErrorBoundaryProps {
  viewKey: string;
  onBackToMenu: () => void;
  children: React.ReactNode;
}

class GameErrorBoundary extends React.Component<
  GameErrorBoundaryProps,
  GameErrorBoundaryState
> {
  declare props: GameErrorBoundaryProps;
  declare setState: (
    nextState: Partial<GameErrorBoundaryState>
  ) => void;
  state: GameErrorBoundaryState = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: Error): GameErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Error inesperado al cargar el juego.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error(`[FAM2PLAY][ErrorBoundary] Failed rendering view "${this.props.viewKey}":`, error, info.componentStack);
  }

  componentDidUpdate(prevProps: { viewKey: string }) {
    if (prevProps.viewKey !== this.props.viewKey && this.state.hasError) {
      this.setState({ hasError: false, errorMessage: '' });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-slate-950 text-white p-6 text-center gap-4">
          <h2 className="font-display text-3xl text-rose-400">No se pudo cargar el juego</h2>
          <p className="text-sm text-slate-300 max-w-md">
            Ocurrió un problema al abrir este juego en el navegador. Puedes reintentar o recargar la página para obtener la última versión.
          </p>
          <p className="text-xs font-mono text-slate-500 max-w-md break-words">
            {this.state.errorMessage}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, errorMessage: '' })}
              className="min-h-[44px] px-5 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
            >
              Reintentar
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="min-h-[44px] px-5 rounded-2xl bg-slate-800 hover:bg-slate-700 text-white font-bold text-sm cursor-pointer border border-slate-700"
            >
              Recargar página
            </button>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, errorMessage: '' });
                this.props.onBackToMenu();
              }}
              className="min-h-[44px] px-5 rounded-2xl bg-transparent hover:bg-slate-900 text-slate-300 font-bold text-sm cursor-pointer border border-slate-700"
            >
              Volver al menú
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const PlayerSetup = lazyWithRetry('PlayerSetup', () => import('./components/PlayerSetup').then((m) => ({ default: m.PlayerSetup })));
const LaBombaGame = lazyWithRetry('LaBombaGame', () => import('./components/LaBombaGame').then((m) => ({ default: m.LaBombaGame })));
const BombaOnlineContainer = lazyWithRetry('BombaOnlineContainer', () => import('./components/bomba/BombaOnlineContainer').then((m) => ({ default: m.BombaOnlineContainer })));
const LaPeorRespuestaSetup = lazyWithRetry('LaPeorRespuestaSetup', () => import('./components/LaPeorRespuestaSetup').then((m) => ({ default: m.LaPeorRespuestaSetup })));
const LaPeorRespuestaGame = lazyWithRetry('LaPeorRespuestaGame', () => import('./components/LaPeorRespuestaGame').then((m) => ({ default: m.LaPeorRespuestaGame })));
const LPROnlineContainer = lazyWithRetry('LPROnlineContainer', () => import('./components/lpr/LPROnlineContainer').then((m) => ({ default: m.LPROnlineContainer })));
const PinturilloGame = lazyWithRetry('PinturilloGame', () => import('./components/pinturillo/PinturilloGame').then((m) => ({ default: m.PinturilloGame })));
const PalabraSecretaGame = lazyWithRetry('PalabraSecretaGame', () => import('./components/palabra-secreta/PalabraSecretaGame').then((m) => ({ default: m.PalabraSecretaGame })));
const CodigoRojoGame = lazyWithRetry('CodigoRojoGame', () => import('./components/codigo-rojo/CodigoRojoGame').then((m) => ({ default: m.CodigoRojoGame })));
const CoartadaGame = lazyWithRetry('CoartadaGame', () => import('./components/coartada/CoartadaGame').then((m) => ({ default: m.CoartadaGame })));
const EntreToposGame = lazyWithRetry('EntreToposGame', () => import('./components/entre-topos/EntreToposGame').then((m) => ({ default: m.EntreToposGame })));
const CantinaGame = lazyWithRetry('CantinaGame', () => import('./components/cantina/CantinaGame').then((m) => ({ default: m.CantinaGame })));
const LaCriptaGame = lazyWithRetry('LaCriptaGame', () => import('./components/la-cripta/LaCriptaGame').then((m) => ({ default: m.LaCriptaGame })));
const UnoSobraGame = lazyWithRetry('UnoSobraGame', () => import('./components/uno-sobra/UnoSobraGame').then((m) => ({ default: m.UnoSobraGame })));
const AdivinaComoPuedasGame = lazyWithRetry('AdivinaComoPuedasGame', () => import('./components/adivina-como-puedas/AdivinaComoPuedasGame').then((m) => ({ default: m.AdivinaComoPuedasGame })));
const Top5ImposibleGame = lazyWithRetry('Top5ImposibleGame', () => import('./components/top5-imposible/Top5ImposibleGame').then((m) => ({ default: m.Top5ImposibleGame })));
const RarisimoGame = lazyWithRetry('RarisimoGame', () => import('./components/rarisimo/RarisimoGame').then((m) => ({ default: m.RarisimoGame })));
const HitOMissGame = lazyWithRetry('HitOMissGame', () => import('./components/hit-o-miss/HitOMissGame').then((m) => ({ default: m.HitOMissGame })));
const AltoElLapizGame = lazyWithRetry('AltoElLapizGame', () => import('./components/alto-el-lapiz/AltoElLapizGame').then((m) => ({ default: m.AltoElLapizGame })));
const TrivialBattleGame = lazyWithRetry('TrivialBattleGame', () => import('./components/trivial-battle/TrivialBattleGame').then((m) => ({ default: m.TrivialBattleGame })));
const QueDiriasGame = lazyWithRetry('QueDiriasGame', () => import('./components/que-dirias/QueDiriasGame').then((m) => ({ default: m.QueDiriasGame })));

const GameLoadingFallback: React.FC = () => (
  <div className="min-h-screen flex flex-col items-center justify-center bg-[#040716] text-slate-200 gap-3 px-6">
    <div className="w-9 h-9 rounded-full border-2 border-violet-400/30 border-t-cyan-300 animate-spin" aria-hidden="true" />
    <p className="text-sm font-semibold text-violet-100/80">Cargando juego...</p>
  </div>
);

const UnavailableGameView: React.FC<{ title: string; onBackToMenu: () => void }> = ({
  title,
  onBackToMenu,
}) => (
  <div className="min-h-screen flex flex-col items-center justify-center bg-slate-950 text-white p-6 text-center gap-4">
    <h2 className="font-display text-3xl text-amber-300">{title}</h2>
    <p className="text-sm text-slate-300 max-w-md">
      Este juego no tiene todos sus archivos disponibles en este entorno.
    </p>
    <button
      type="button"
      onClick={onBackToMenu}
      className="min-h-[46px] px-6 rounded-2xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer"
    >
      Volver al menú
    </button>
  </div>
);

type AppView =
  | 'MENU'
  | 'BOMBA_ONLINE'
  | 'LPR_ONLINE'
  | 'PINTURILLO'
  | 'PALABRA_SECRETA'
  | 'CODIGO_ROJO'
  | 'COARTADA'
  | 'ENTRE_TOPOS'
  | 'CANTINA'
  | 'FORTUNARIUM'
  | 'LA_CRIPTA'
  | 'DARK_PROTOCOL'
  | 'CUANTO_TE_ATREVES'
  | 'UNO_SOBRA'
  | 'EL_PRECIO_JUSTO'
  | 'ADIVINA_COMO_PUEDAS'
  | 'TOP_5_IMPOSIBLE'
  | 'RARISIMO'
  | 'HIT_O_MISS'
  | 'ALTO_EL_LAPIZ'
  | 'TRIVIAL_BATTLE'
  | 'QUE_DIRIAS'
  | 'BOMBA_LOCAL_SETUP'
  | 'BOMBA_LOCAL_GAME'
  | 'LPR_LOCAL_SETUP'
  | 'LPR_LOCAL_GAME';

export default function App() {
  const activeSession = sessionRecovery.getActiveSession();

  const [urlRoomCode, setUrlRoomCode] = useState<string>(() => {
    if (activeSession?.roomCode) return activeSession.roomCode;
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return params.get('room') || '';
    }
    return '';
  });

  const [currentView, setCurrentView] = useState<AppView>(() => {
    if (activeSession) {
      if (activeSession.gameType === 'la-bomba') return 'BOMBA_ONLINE';
      if (activeSession.gameType === 'la-peor-respuesta') return 'LPR_ONLINE';
      if (activeSession.gameType === 'pinturillo') return 'PINTURILLO';
      if (activeSession.gameType === 'palabra-secreta') return 'PALABRA_SECRETA';
      if ((activeSession.gameType as string) === 'codigo-rojo') return 'CODIGO_ROJO';
      if ((activeSession.gameType as string) === 'coartada') return 'COARTADA';
      if ((activeSession.gameType as string) === 'entre-topos') return 'ENTRE_TOPOS';
      if (
        (activeSession.gameType as string) === 'la_cantina_del_farol' ||
        (activeSession.gameType as string) === 'la-cantina-del-farol'
      ) {
        return 'CANTINA';
      }
      if ((activeSession.gameType as string) === 'fortunarium') {
        return 'FORTUNARIUM';
      }
      if ((activeSession.gameType as string) === 'la-cripta') {
        return 'LA_CRIPTA';
      }
      if ((activeSession.gameType as string) === 'dark-protocol') {
        return 'DARK_PROTOCOL';
      }
      if ((activeSession.gameType as string) === 'cuanto-te-atreves') {
        return 'CUANTO_TE_ATREVES';
      }
      if ((activeSession.gameType as string) === 'uno-sobra') {
        return 'UNO_SOBRA';
      }
      if ((activeSession.gameType as string) === 'el-precio-justo') {
        return 'EL_PRECIO_JUSTO';
      }
      if ((activeSession.gameType as string) === 'adivina-como-puedas') {
        return 'ADIVINA_COMO_PUEDAS';
      }
      if ((activeSession.gameType as string) === 'top-5-imposible') {
        return 'TOP_5_IMPOSIBLE';
      }
      if ((activeSession.gameType as string) === 'rarisimo') {
        return 'RARISIMO';
      }
      if ((activeSession.gameType as string) === 'hit-o-miss') {
        return 'HIT_O_MISS';
      }
      if ((activeSession.gameType as string) === 'alto-el-lapiz') {
        return 'ALTO_EL_LAPIZ';
      }
      if ((activeSession.gameType as string) === 'trivial-battle') {
        return 'TRIVIAL_BATTLE';
      }
      if ((activeSession.gameType as string) === 'que-dirias') {
        return 'QUE_DIRIAS';
      }
    }

    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const game = params.get('game');
      const room = params.get('room');

      if (game === 'la-bomba') return 'BOMBA_ONLINE';
      if (game === 'la-peor-respuesta') return 'LPR_ONLINE';
      if (game === 'pinturillo') return 'PINTURILLO';
      if (game === 'palabra-secreta') return 'PALABRA_SECRETA';
      if (game === 'codigo-rojo') return 'CODIGO_ROJO';
      if (game === 'coartada') return 'COARTADA';
      if (game === 'entre-topos') return 'ENTRE_TOPOS';
      if (game === 'la_cantina_del_farol' || game === 'la-cantina-del-farol') return 'CANTINA';
      if (game === 'fortunarium') return 'FORTUNARIUM';
      if (game === 'la-cripta') return 'LA_CRIPTA';
      if (game === 'dark-protocol') return 'DARK_PROTOCOL';
      if (game === 'cuanto-te-atreves') return 'CUANTO_TE_ATREVES';
      if (game === 'uno-sobra') return 'UNO_SOBRA';
      if (game === 'el-precio-justo') return 'EL_PRECIO_JUSTO';
      if (game === 'adivina-como-puedas') return 'ADIVINA_COMO_PUEDAS';
      if (game === 'top-5-imposible') return 'TOP_5_IMPOSIBLE';
      if (game === 'rarisimo') return 'RARISIMO';
      if (game === 'hit-o-miss') return 'HIT_O_MISS';
      if (game === 'alto-el-lapiz') return 'ALTO_EL_LAPIZ';
      if (game === 'trivial-battle') return 'TRIVIAL_BATTLE';
      if (game === 'que-dirias') return 'QUE_DIRIAS';
      if (room) {
        return 'PINTURILLO';
      }
    }
    return 'MENU';
  });

  // Local modes state (optional pass-and-play fallbacks)
  const [gamePlayers, setGamePlayers] = useState<Player[]>([]);
  const [gameConfig, setGameConfig] = useState<GameConfig>({
    startingLives: 3,
    allowedMistakesPerRound: 3,
  });

  const [lprPlayers, setLprPlayers] = useState<LPRPlayer[]>([]);
  const [lprConfig, setLprConfig] = useState<LaPeorRespuestaConfig>({
    totalRounds: 10,
  });

  const handleSelectGame = (gameId: string) => {
    if (gameId === 'la-bomba') {
      setCurrentView('BOMBA_ONLINE');
    } else if (gameId === 'la-peor-respuesta') {
      setCurrentView('LPR_ONLINE');
    } else if (gameId === 'pinturillo') {
      setCurrentView('PINTURILLO');
    } else if (gameId === 'palabra-secreta') {
      setCurrentView('PALABRA_SECRETA');
    } else if (gameId === 'codigo-rojo') {
      setCurrentView('CODIGO_ROJO');
    } else if (gameId === 'coartada') {
      setCurrentView('COARTADA');
    } else if (gameId === 'entre-topos') {
      setCurrentView('ENTRE_TOPOS');
    } else if (gameId === 'la_cantina_del_farol' || gameId === 'la-cantina-del-farol') {
      setCurrentView('CANTINA');
    } else if (gameId === 'fortunarium') {
      setCurrentView('FORTUNARIUM');
    } else if (gameId === 'la-cripta') {
      setCurrentView('LA_CRIPTA');
    } else if (gameId === 'dark-protocol') {
      setCurrentView('DARK_PROTOCOL');
    } else if (gameId === 'cuanto-te-atreves') {
      setCurrentView('CUANTO_TE_ATREVES');
    } else if (gameId === 'uno-sobra') {
      setCurrentView('UNO_SOBRA');
    } else if (gameId === 'el-precio-justo') {
      setCurrentView('EL_PRECIO_JUSTO');
    } else if (gameId === 'adivina-como-puedas') {
      setCurrentView('ADIVINA_COMO_PUEDAS');
    } else if (gameId === 'top-5-imposible') {
      setCurrentView('TOP_5_IMPOSIBLE');
    } else if (gameId === 'rarisimo') {
      setCurrentView('RARISIMO');
    } else if (gameId === 'hit-o-miss') {
      setCurrentView('HIT_O_MISS');
    } else if (gameId === 'alto-el-lapiz') {
      setCurrentView('ALTO_EL_LAPIZ');
    } else if (gameId === 'trivial-battle') {
      setCurrentView('TRIVIAL_BATTLE');
    } else if (gameId === 'que-dirias') {
      setCurrentView('QUE_DIRIAS');
    }
  };

  const handleBackToMenu = () => {
    sessionRecovery.clearActiveSession();
    setUrlRoomCode('');
    setCurrentView('MENU');
  };

  const handleSwitchGame = (
    game:
      | 'la-bomba'
      | 'la-peor-respuesta'
      | 'pinturillo'
      | 'palabra-secreta'
      | 'codigo-rojo'
      | 'coartada'
      | 'entre-topos'
      | 'la_cantina_del_farol'
      | 'fortunarium'
      | 'la-cripta'
      | 'cuanto-te-atreves'
      | 'uno-sobra'
      | 'el-precio-justo'
      | 'adivina-como-puedas'
      | 'top-5-imposible'
      | 'rarisimo'
      | 'hit-o-miss'
      | 'alto-el-lapiz'
      | 'trivial-battle'
      | 'que-dirias',
    code: string
  ) => {
    setUrlRoomCode(code);
    if (game === 'la-bomba') setCurrentView('BOMBA_ONLINE');
    else if (game === 'la-peor-respuesta') setCurrentView('LPR_ONLINE');
    else if (game === 'pinturillo') setCurrentView('PINTURILLO');
    else if (game === 'palabra-secreta') setCurrentView('PALABRA_SECRETA');
    else if (game === 'codigo-rojo') setCurrentView('CODIGO_ROJO');
    else if (game === 'coartada') setCurrentView('COARTADA');
    else if (game === 'entre-topos') setCurrentView('ENTRE_TOPOS');
    else if (game === 'la_cantina_del_farol') setCurrentView('CANTINA');
    else if (game === 'fortunarium') setCurrentView('FORTUNARIUM');
    else if (game === 'la-cripta') setCurrentView('LA_CRIPTA');
    else if (game === 'cuanto-te-atreves') setCurrentView('CUANTO_TE_ATREVES');
    else if (game === 'uno-sobra') setCurrentView('UNO_SOBRA');
    else if (game === 'el-precio-justo') setCurrentView('EL_PRECIO_JUSTO');
    else if (game === 'adivina-como-puedas') setCurrentView('ADIVINA_COMO_PUEDAS');
    else if (game === 'top-5-imposible') setCurrentView('TOP_5_IMPOSIBLE');
    else if (game === 'rarisimo') setCurrentView('RARISIMO');
    else if (game === 'hit-o-miss') setCurrentView('HIT_O_MISS');
    else if (game === 'alto-el-lapiz') setCurrentView('ALTO_EL_LAPIZ');
    else if (game === 'trivial-battle') setCurrentView('TRIVIAL_BATTLE');
    else if (game === 'que-dirias') setCurrentView('QUE_DIRIAS');
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-['Plus_Jakarta_Sans',sans-serif]">
      {/* Backend cold-start / connection modal (indeterminate, Spanish Spain, non-intrusive) */}
      <BackendConnectingModal />
      {/* Unobtrusive automatic reconnection banner across all games */}
      <ConnectionStatusBanner />

      {currentView === 'MENU' && (
        <MainMenu onSelectGame={handleSelectGame} />
      )}

      <GameErrorBoundary viewKey={currentView} onBackToMenu={handleBackToMenu}>
      <Suspense fallback={<GameLoadingFallback />}>
      {/* 1. LA BOMBA (ONLINE MULTIPLAYER) */}
      {currentView === 'BOMBA_ONLINE' && (
        <BombaOnlineContainer
          onBackToMenu={handleBackToMenu}
          initialRoomCode={urlRoomCode}
          onSwitchGame={handleSwitchGame}
        />
      )}

      {/* 2. LA PEOR RESPUESTA (ONLINE MULTIPLAYER) */}
      {currentView === 'LPR_ONLINE' && (
        <LPROnlineContainer
          onBackToMenu={handleBackToMenu}
          initialRoomCode={urlRoomCode}
          onSwitchGame={handleSwitchGame}
        />
      )}

      {/* 3. PINTURILLO (ONLINE MULTIPLAYER) */}
      {currentView === 'PINTURILLO' && (
        <PinturilloGame
          onBackToMenu={handleBackToMenu}
          initialRoomCode={urlRoomCode}
          onSwitchGame={handleSwitchGame}
        />
      )}

      {/* 4. PALABRA SECRETA (ONLINE MULTIPLAYER) */}
      {currentView === 'PALABRA_SECRETA' && (
        <PalabraSecretaGame
          onBackToMenu={handleBackToMenu}
          initialRoomCode={urlRoomCode}
          onSwitchGame={handleSwitchGame}
        />
      )}

      {/* 5. CÓDIGO ROJO (ONLINE MULTIPLAYER COOPERATIVE) */}
      {currentView === 'CODIGO_ROJO' && (
        <CodigoRojoGame
          onBackToMenu={handleBackToMenu}
          initialRoomCode={urlRoomCode}
          onSwitchGame={handleSwitchGame}
        />
      )}

      {/* 6. COARTADA (ONLINE MULTIPLAYER NOIR DEDUCTION 1v1) */}
      {currentView === 'COARTADA' && (
        <CoartadaGame
          onBackToMenu={handleBackToMenu}
          initialRoomCode={urlRoomCode}
          onSwitchGame={handleSwitchGame}
        />
      )}

      {/* 7. ENTRE TOPOS (ONLINE MULTIPLAYER SOCIAL DEDUCTION 3-10 PLAYERS) */}
      {currentView === 'ENTRE_TOPOS' && (
        <EntreToposGame
          onBackToMenu={handleBackToMenu}
          initialRoomCode={urlRoomCode}
          onSwitchGame={handleSwitchGame}
        />
      )}

      {/* 8. LA CANTINA DEL FAROL (ONLINE MULTIPLAYER BLUFF & ROULETTE 2-4 PLAYERS) */}
      {currentView === 'CANTINA' && (
        <CantinaGame
          onBackToMenu={handleBackToMenu}
          initialRoomCode={urlRoomCode}
          onSwitchGame={handleSwitchGame}
        />
      )}

      {/* 9. FORTUNARIUM (UNAVAILABLE IN CURRENT SNAPSHOT) */}
      {currentView === 'FORTUNARIUM' && (
        <UnavailableGameView title="FORTUNARIUM" onBackToMenu={handleBackToMenu} />
      )}

      {/* 10. LA CRIPTA (ONLINE COOPERATIVE PROCEDURAL DUNGEON ADVENTURE 2-4 PLAYERS) */}
      {currentView === 'LA_CRIPTA' && (
        <LaCriptaGame
          onBackToMenu={handleBackToMenu}
          initialRoomCode={urlRoomCode}
          onSwitchGame={handleSwitchGame}
        />
      )}

      {/* 11. DARK PROTOCOL (UNAVAILABLE IN CURRENT SNAPSHOT) */}
      {currentView === 'DARK_PROTOCOL' && (
        <UnavailableGameView title="DARK PROTOCOL" onBackToMenu={handleBackToMenu} />
      )}

      {/* 12. ¿CUÁNTO TE ATREVES? (UNAVAILABLE IN CURRENT SNAPSHOT) */}
      {currentView === 'CUANTO_TE_ATREVES' && (
        <UnavailableGameView title="¿CUÁNTO TE ATREVES?" onBackToMenu={handleBackToMenu} />
      )}

      {/* 13. UNO SOBRA (ONLINE MULTIPLAYER SOCIAL ELIMINATION 3-10 PLAYERS) */}
      {currentView === 'UNO_SOBRA' && (
        <UnoSobraGame
          onBackToMenu={handleBackToMenu}
          initialRoomCode={urlRoomCode}
          onSwitchGame={handleSwitchGame}
        />
      )}

      {/* 14. EL PRECIO JUSTO (UNAVAILABLE IN CURRENT SNAPSHOT) */}
      {currentView === 'EL_PRECIO_JUSTO' && (
        <UnavailableGameView title="EL PRECIO JUSTO" onBackToMenu={handleBackToMenu} />
      )}

      {/* 15. ADIVINA COMO PUEDAS (TEAM GUESSING PARTY GAME - SHARED & MULTI DEVICE) */}
      {currentView === 'ADIVINA_COMO_PUEDAS' && (
        <AdivinaComoPuedasGame
          onBackToMenu={handleBackToMenu}
          initialRoomCode={urlRoomCode}
        />
      )}

      {/* 16. TOP 5 IMPOSIBLE (POPULAR ANSWERS STRATEGY GAME) */}
      {currentView === 'TOP_5_IMPOSIBLE' && (
        <Top5ImposibleGame
          onBackToMenu={handleBackToMenu}
          initialRoomCode={urlRoomCode}
        />
      )}

      {/* 17. RARÍSIMO (PROCEDURAL RARE-ANSWER MULTIPLAYER GAME) */}
      {currentView === 'RARISIMO' && (
        <RarisimoGame
          onBackToMenu={handleBackToMenu}
          initialRoomCode={urlRoomCode}
        />
      )}

      {/* 18. HIT O MISS (MULTIPLAYER MUSIC GUESSING GAME) */}
      {currentView === 'HIT_O_MISS' && (
        <HitOMissGame
          onBackToMenu={handleBackToMenu}
          initialRoomCode={urlRoomCode}
        />
      )}

      {/* 19. ALTO EL LÁPIZ (MULTIPLAYER STOP / BASTA WORD GAME) */}
      {currentView === 'ALTO_EL_LAPIZ' && (
        <AltoElLapizGame
          onBackToMenu={handleBackToMenu}
          initialRoomCode={urlRoomCode}
        />
      )}

      {/* 20. TRIVIAL BATTLE (MULTIPLAYER 4-CHOICE TRIVIA GAME) */}
      {currentView === 'TRIVIAL_BATTLE' && (
        <TrivialBattleGame
          onBackToMenu={handleBackToMenu}
          initialRoomCode={urlRoomCode}
        />
      )}

      {/* 21. ¿QUÉ DIRÍAS? (MULTIPLAYER & SOLO 2-CHOICE TRIVIA GAME) */}
      {currentView === 'QUE_DIRIAS' && (
        <QueDiriasGame
          onBackToMenu={handleBackToMenu}
          initialRoomCode={urlRoomCode}
        />
      )}

      {/* OPTIONAL LOCAL PASS-AND-PLAY FALLBACKS */}
      {currentView === 'BOMBA_LOCAL_SETUP' && (
        <PlayerSetup
          onStartGame={(p, c) => {
            setGamePlayers(p);
            setGameConfig(c);
            setCurrentView('BOMBA_LOCAL_GAME');
          }}
          onBackToMenu={handleBackToMenu}
        />
      )}

      {currentView === 'BOMBA_LOCAL_GAME' && (
        <LaBombaGame
          initialPlayers={gamePlayers}
          gameConfig={gameConfig}
          onBackToMenu={handleBackToMenu}
        />
      )}

      {currentView === 'LPR_LOCAL_SETUP' && (
        <LaPeorRespuestaSetup
          onStartGame={(p, c) => {
            setLprPlayers(p);
            setLprConfig(c);
            setCurrentView('LPR_LOCAL_GAME');
          }}
          onBackToMenu={handleBackToMenu}
        />
      )}

      {currentView === 'LPR_LOCAL_GAME' && (
        <LaPeorRespuestaGame
          initialPlayers={lprPlayers}
          config={lprConfig}
          onBackToMenu={handleBackToMenu}
        />
      )}
      </Suspense>
      </GameErrorBoundary>
    </div>
  );
}
