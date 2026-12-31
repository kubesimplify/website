const denseBlocks = Array.from({ length: 8 }, (_, index) => index + 1);
const experts = Array.from({ length: 8 }, (_, index) => index + 1);

export default function Day6DenseMoEAnimation() {
  return (
    <figure className="day6-moe" aria-labelledby="day6-moe-title">
      <style dangerouslySetInnerHTML={{ __html: `
        .day6-moe {
          margin: 2rem 0;
          border: 1px solid var(--border-subtle);
          border-radius: 8px;
          background: var(--bg-card);
          box-shadow: var(--card-shadow);
          overflow: hidden;
        }

        .day6-moe * {
          box-sizing: border-box;
        }

        .day6-moe__inner {
          padding: 1.5rem;
        }

        .day6-moe__eyebrow {
          margin: 0 0 0.35rem;
          color: var(--accent);
          font-size: 0.72rem;
          font-weight: 850;
          text-transform: uppercase;
        }

        .day6-moe__title {
          margin: 0;
          color: var(--text-primary);
          font-size: 1.45rem;
          line-height: 1.25;
        }

        .day6-moe__intro {
          max-width: 49rem;
          margin: 0.55rem 0 1.35rem;
          color: var(--text-secondary);
          font-size: 0.94rem;
          line-height: 1.6;
        }

        .day6-moe__lanes {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 1rem;
        }

        .day6-moe__lane {
          min-width: 0;
          padding: 1rem;
          border-top: 4px solid var(--lane-color);
          background: color-mix(in srgb, var(--lane-color) 7%, var(--bg-elevated));
        }

        .day6-moe__lane-head {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 0.75rem;
        }

        .day6-moe__lane-title {
          margin: 0;
          color: var(--text-primary);
          font-size: 1rem;
          line-height: 1.25;
        }

        .day6-moe__lane-tag {
          flex: 0 0 auto;
          padding: 0.25rem 0.45rem;
          border: 1px solid color-mix(in srgb, var(--lane-color) 55%, var(--border-subtle));
          border-radius: 6px;
          color: var(--lane-color);
          font-size: 0.65rem;
          font-weight: 900;
          text-transform: uppercase;
        }

        .day6-moe__copy {
          min-height: 3.6rem;
          margin: 0.5rem 0 0.9rem;
          color: var(--text-secondary);
          font-size: 0.78rem;
          line-height: 1.48;
        }

        .day6-moe__flow {
          position: relative;
          display: grid;
          grid-template-columns: 3rem minmax(0, 1fr);
          gap: 0.65rem;
          align-items: center;
          min-height: 9.5rem;
          padding: 0.75rem;
          border: 1px solid var(--border-subtle);
          border-radius: 8px;
          background: var(--bg-card);
          overflow: hidden;
        }

        .day6-moe__token {
          display: grid;
          place-items: center;
          width: 2.55rem;
          height: 2.55rem;
          border: 2px solid var(--lane-color);
          border-radius: 50%;
          background: color-mix(in srgb, var(--lane-color) 12%, var(--bg-card));
          color: var(--text-primary);
          font-size: 0.6rem;
          font-weight: 950;
          animation: day6MoeToken 3.7s ease-in-out 1 forwards;
        }

        .day6-moe__blocks {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 0.45rem;
        }

        .day6-moe__block {
          display: grid;
          place-items: center;
          min-width: 0;
          aspect-ratio: 1.35;
          border: 1px solid var(--border-medium);
          border-radius: 6px;
          background: var(--bg-elevated);
          color: var(--text-secondary);
          font-size: 0.64rem;
          font-weight: 900;
        }

        .day6-moe__lane--dense .day6-moe__block {
          animation: day6DenseBlock 3.7s ease-in-out 1 forwards;
          animation-delay: calc(var(--block-index) * 0.08s);
        }

        .day6-moe__lane--experts .day6-moe__block--active {
          border-color: #76b900;
          animation: day6ExpertBlock 3.7s ease-in-out 1 forwards;
        }

        .day6-moe__router {
          grid-column: 1 / -1;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 0.45rem;
          margin-bottom: 0.1rem;
          color: #76b900;
          font-size: 0.68rem;
          font-weight: 900;
          text-transform: uppercase;
        }

        .day6-moe__router::before,
        .day6-moe__router::after {
          content: '';
          width: 1.3rem;
          height: 1px;
          background: #76b900;
        }

        .day6-moe__math {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 0.55rem;
          margin-top: 0.85rem;
        }

        .day6-moe__fact {
          min-width: 0;
          padding: 0.65rem;
          border-left: 3px solid var(--lane-color);
          background: color-mix(in srgb, var(--lane-color) 6%, var(--bg-card));
        }

        .day6-moe__fact strong {
          display: block;
          color: var(--lane-color);
          font-size: 0.67rem;
          font-weight: 950;
          text-transform: uppercase;
        }

        .day6-moe__fact span {
          display: block;
          margin-top: 0.25rem;
          color: var(--text-primary);
          font-size: 0.74rem;
          line-height: 1.38;
        }

        .day6-moe__warning {
          margin: 1rem 0 0;
          padding: 0.85rem 1rem;
          border-left: 4px solid #f59e0b;
          background: color-mix(in srgb, #f59e0b 8%, var(--bg-card));
          color: var(--text-secondary);
          font-size: 0.82rem;
          line-height: 1.5;
        }

        .day6-moe__warning strong {
          color: #f59e0b;
        }

        @keyframes day6MoeToken {
          0%, 12% { opacity: 0.45; transform: translateX(-0.35rem) scale(0.9); }
          24%, 100% { opacity: 1; transform: translateX(0) scale(1); }
        }

        @keyframes day6DenseBlock {
          0%, 24% {
            border-color: var(--border-medium);
            background: var(--bg-elevated);
            color: var(--text-secondary);
          }
          34%, 100% {
            border-color: #38bdf8;
            background: color-mix(in srgb, #38bdf8 18%, var(--bg-card));
            color: var(--text-primary);
          }
        }

        @keyframes day6ExpertBlock {
          0%, 24% {
            background: var(--bg-elevated);
            box-shadow: none;
          }
          34%, 100% {
            background: color-mix(in srgb, #76b900 20%, var(--bg-card));
            box-shadow: inset 0 0 0 1px #76b900;
          }
        }

        @media (max-width: 760px) {
          .day6-moe__inner {
            padding: 1rem;
          }

          .day6-moe__lanes {
            grid-template-columns: 1fr;
          }

          .day6-moe__copy {
            min-height: 0;
          }
        }

        @media (max-width: 420px) {
          .day6-moe__lane-head,
          .day6-moe__math {
            grid-template-columns: 1fr;
          }

          .day6-moe__lane-head {
            display: grid;
          }

          .day6-moe__lane-tag {
            justify-self: start;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .day6-moe__token,
          .day6-moe__block {
            animation: none !important;
          }

          .day6-moe__lane--dense .day6-moe__block {
            border-color: #38bdf8;
            background: color-mix(in srgb, #38bdf8 18%, var(--bg-card));
            color: var(--text-primary);
          }

          .day6-moe__lane--experts .day6-moe__block--active {
            background: color-mix(in srgb, #76b900 20%, var(--bg-card));
            box-shadow: inset 0 0 0 1px #76b900;
          }
        }
      ` }} />

      <div className="day6-moe__inner">
        <p className="day6-moe__eyebrow">Total is not active</p>
        <h3 className="day6-moe__title" id="day6-moe-title">
          Dense and MoE models route a token differently
        </h3>
        <p className="day6-moe__intro">
          A dense model uses its main blocks for every token. An MoE router picks a few experts per token. Size for all the weights, including any experts offloaded to CPU memory.
        </p>

        <div className="day6-moe__lanes">
          <section className="day6-moe__lane day6-moe__lane--dense" style={{ '--lane-color': '#38bdf8' }}>
            <div className="day6-moe__lane-head">
              <h4 className="day6-moe__lane-title">Dense model</h4>
              <span className="day6-moe__lane-tag">One main path</span>
            </div>
            <p className="day6-moe__copy">Each token passes through the same learned transformer blocks.</p>
            <div className="day6-moe__flow" aria-label="A token activates every dense block">
              <span className="day6-moe__token">token</span>
              <div className="day6-moe__blocks">
                {denseBlocks.map((block, index) => (
                  <span className="day6-moe__block" key={block} style={{ '--block-index': index }}>B{block}</span>
                ))}
              </div>
            </div>
            <div className="day6-moe__math">
              <div className="day6-moe__fact">
                <strong>Must fit</strong>
                <span>All model weights</span>
              </div>
              <div className="day6-moe__fact">
                <strong>Per token</strong>
                <span>The same main path participates</span>
              </div>
            </div>
          </section>

          <section className="day6-moe__lane day6-moe__lane--experts" style={{ '--lane-color': '#76b900' }}>
            <div className="day6-moe__lane-head">
              <h4 className="day6-moe__lane-title">Mixture-of-Experts model</h4>
              <span className="day6-moe__lane-tag">Routed path</span>
            </div>
            <p className="day6-moe__copy">The router chooses a small subset of expert blocks for this example token.</p>
            <div className="day6-moe__flow" aria-label="A router activates two of eight experts">
              <span className="day6-moe__token">token</span>
              <div className="day6-moe__blocks">
                <span className="day6-moe__router">router selects two</span>
                {experts.map((expert) => (
                  <span
                    className={`day6-moe__block ${expert === 2 || expert === 6 ? 'day6-moe__block--active' : ''}`}
                    key={expert}
                  >
                    E{expert}
                  </span>
                ))}
              </div>
            </div>
            <div className="day6-moe__math">
              <div className="day6-moe__fact">
                <strong>Must fit</strong>
                <span>All experts and shared weights</span>
              </div>
              <div className="day6-moe__fact">
                <strong>Per token</strong>
                <span>Only selected experts are active</span>
              </div>
            </div>
          </section>
        </div>

        <p className="day6-moe__warning">
          <strong>Important:</strong> active parameters are a compute clue, not a speed promise. Attention, routing, memory traffic, kernels, and the runtime still matter.
        </p>
      </div>
    </figure>
  );
}
