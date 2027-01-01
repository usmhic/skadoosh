/**
 * The landing page of the static site: the games on GitHub Pages, with no server. It is rendered
 * to plain HTML by site/build.mjs, so nothing here may use state or effects; the one moving part,
 * the fence at the top, is site/fence.js.
 */
import { CATEGORIES } from '@skaddosh/play-core';
import type { ReactNode } from 'react';
import { LOOK, SheepMark } from './games/flock/art';
import { GAME_MODULES } from './games/registry';

const REPO = 'https://github.com/usmhic/skadoosh';

/** What each learning game is really about, in the words of its field reports. The quick games
 * teach nothing and aren't listed. */
const LEARN: Record<string, [does: string, called: string]> = {
  flock: ['You put a fence between white sheep and dark ones.', 'a linear classifier'],
  parrot: ['Pip says the word it has heard most often.', 'a language model'],
  lostfound: ['Things that are alike stand close together.', 'an embedding'],
  valley: ['You feel the slope in the fog and step downhill.', 'gradient descent'],
  hunch: ['Every bead you see changes your mind a little.', 'Bayesian thinking'],
  conveyor: ['Each question sends a crate left or right.', 'a decision tree'],
};

/** Sheep on the hero's meadow, white or dark: x and y on its 200 by 84 grid. */
const SHEEP: Array<[number, number, 0 | 1]> = [
  [66, 15, 0],
  [80, 24, 0],
  [94, 13, 0],
  [106, 30, 0],
  [119, 40, 0],
  [130, 22, 0],
  [137, 50, 0],
  [68, 40, 1],
  [79, 52, 1],
  [90, 66, 1],
  [100, 51, 1],
  [113, 70, 1],
  [127, 66, 1],
  [70, 70, 1],
];
/** More of the flock at the edges, for wide screens only. They are always on the right side. */
const EDGES: Array<[number, number, 0 | 1]> = [
  [12, 7, 0],
  [30, 12, 0],
  [47, 9, 0],
  [156, 18, 0],
  [172, 38, 0],
  [188, 22, 0],
  [180, 52, 0],
  [14, 58, 1],
  [34, 72, 1],
  [46, 50, 1],
  [160, 76, 1],
];

function Meadow() {
  return (
    <div className="meadow" data-fence>
      <p className="verdict" aria-live="polite">
        Drag the two posts until every sheep is on its own side.
      </p>
      <svg
        viewBox="0 0 200 84"
        preserveAspectRatio="xMidYMid slice"
        role="group"
        aria-label="A meadow with white and dark sheep, and a fence you can move"
      >
        <path data-night d="M0 40 L200 40 V84 H0 Z" fill={LOOK.night} opacity={0.88} />
        {EDGES.map(([x, y, wool]) => (
          <SheepMark key={`${x}-${y}`} at={{ x, y }} wool={wool} night scale={1.5} />
        ))}
        {SHEEP.map(([x, y, wool]) => (
          <g key={`${x}-${y}`} data-sheep={`${x},${y},${wool}`}>
            <SheepMark at={{ x, y }} wool={wool} night scale={1.7} />
          </g>
        ))}
        <path data-rail d="M0 40 H200" fill="none" stroke={LOOK.ink} strokeWidth={2.4} />
        <path data-rail d="M0 40 H200" fill="none" stroke={LOOK.woodLight} strokeWidth={1.3} />
        {[64, 136].map((x, i) => (
          <g
            key={x}
            data-post={x}
            transform={`translate(${x} 40)`}
            role="slider"
            tabIndex={0}
            aria-orientation="vertical"
            aria-label={i ? 'Right fence post' : 'Left fence post'}
            aria-valuemin={4}
            aria-valuemax={80}
            aria-valuenow={40}
          >
            <circle r={8} fill="transparent" />
            <circle r={3.6} fill={LOOK.gold} stroke={LOOK.ink} strokeWidth={0.9} />
            <path
              d="M-1.2 -0.7 L0 -2 L1.2 -0.7 M-1.2 0.7 L0 2 L1.2 0.7"
              fill="none"
              stroke={LOOK.ink}
              strokeWidth={0.7}
            />
          </g>
        ))}
      </svg>
    </div>
  );
}

function PlayLink({ children, to = '' }: { children: ReactNode; to?: string }) {
  return (
    <a className="play" href={`./play/${to}`}>
      {children}
    </a>
  );
}

export function SitePage() {
  return (
    <>
      <a className="skip" href="#games">
        Skip to the games
      </a>
      <header className="masthead">
        <a className="mark" href="./" aria-label="skadoosh, home">
          <img src="./play/brand/mark.png" alt="" width={40} height={40} />
          skadoosh
        </a>
        <nav aria-label="Site">
          <a href="#why">How they teach</a>
          <a href="#code">The code</a>
          <PlayLink>Play</PlayLink>
        </nav>
      </header>

      <main>
        <section className="hero">
          <div className="hero-text">
            <h1>Play first. Find out it was AI after.</h1>
            <p>
              Six small games, two minutes a round. Each one is a real idea from machine learning,
              wearing a costume. And three quick ones that are just for fun.
            </p>
          </div>
          <Meadow />
        </section>

        <section className="games" id="games" aria-labelledby="games-title">
          <h2 id="games-title">Pick one. They all open here, in your browser.</h2>
          <ul>
            {GAME_MODULES.map(({ info, card }) => (
              <li key={info.id}>
                <a href={`./play/#/${info.id}`} style={{ background: info.plate }}>
                  <span className="cover" style={{ background: card.background }}>
                    <card.Cover />
                  </span>
                  <span className="label">
                    <strong>{info.name}</strong>
                    <span>{info.tagline}</span>
                    <small>
                      {CATEGORIES.find((c) => c.id === info.category)?.name} · {info.minutes}
                    </small>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section className="why" id="why" aria-labelledby="why-title">
          <div className="why-text">
            <h2 id="why-title">Then the game tells you what you did</h2>
            <p>
              Each game has four chapters, and each chapter ends with a field report: what you did,
              what it’s really called, where it’s used, what the game left out, and where to read
              more. One question checks that it stuck.
            </p>
          </div>
          <dl>
            {GAME_MODULES.filter(({ info }) => LEARN[info.id]).map(({ info }) => (
              <div key={info.id}>
                <dt>
                  {LEARN[info.id]![0]} <span>{info.name}</span>
                </dt>
                <dd>That’s {LEARN[info.id]![1]}.</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="box" aria-labelledby="box-title">
          <h2 id="box-title">Nothing to set up</h2>
          <ul>
            <li>
              <strong>No account.</strong> Your stars and bests stay in your browser.
            </li>
            <li>
              <strong>Phone or computer.</strong> Add it to your home screen and it opens full
              screen.
            </li>
            <li>
              <strong>Free and open.</strong> No adverts, no tracking, nothing to buy.
            </li>
          </ul>
          <PlayLink>Open the games</PlayLink>
        </section>

        <section className="code" id="code" aria-labelledby="code-title">
          <h2 id="code-title">Look inside the box</h2>
          <div>
            <h3>How it’s built</h3>
            <p>
              Each game’s rules are plain TypeScript, tested without a browser. React draws them,
              and every claim about AI has a source beside it in the code.
            </p>
            <a href={`${REPO}/blob/main/apps/play/README.md`}>Read how it works</a>
          </div>
          <div>
            <h3>Add your own game</h3>
            <p>
              A package for the rules, a folder for the pictures, one line in the game list. The
              guide has the five steps.
            </p>
            <a href={`${REPO}/blob/main/CONTRIBUTING.md`}>Start contributing</a>
          </div>
          <div>
            <h3>Start with an AI assistant</h3>
            <p>
              Clone it, open your assistant in the folder and ask for a tour. It reads AGENTS.md
              first: the map, the commands and the rules.
            </p>
            <a href={`${REPO}/blob/main/AGENTS.md`}>Read AGENTS.md</a>
          </div>
          <div>
            <h3>Host it with a leaderboard</h3>
            <p>
              One Docker image adds names, sign-in and a world leaderboard. It needs only a
              PostgreSQL database.
            </p>
            <a href={`${REPO}/blob/main/docs/deployment.md`}>Deployment guide</a>
          </div>
        </section>
      </main>

      <footer className="foot">
        <p>
          skadoosh is open source, under the <a href={`${REPO}/blob/main/LICENSE`}>AGPL</a>. Closed
          products need a <a href={`${REPO}/blob/main/LICENSING.md`}>commercial licence</a>.
        </p>
        <p>
          <a href={REPO}>GitHub</a>
          <a href={`${REPO}/issues`}>Report a problem</a>
        </p>
      </footer>
    </>
  );
}
