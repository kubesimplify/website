import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkRehype from 'remark-rehype';
import rehypeRaw from 'rehype-raw';
import rehypeSlug from 'rehype-slug';
import rehypeAutolinkHeadings from 'rehype-autolink-headings';
import rehypePrettyCode from 'rehype-pretty-code';
import rehypeReact from 'rehype-react';
import * as prod from 'react/jsx-runtime';
import LLMBatchingAnimation from '@/components/LLMBatchingAnimation';
import LLMLifecycleAnimation from '@/components/LLMLifecycleAnimation';
import LLMRequestAnimation from '@/components/LLMRequestAnimation';
import GB10MemoryAnimation from '@/components/GB10MemoryAnimation';
import NVFP4MicroscalingAnimation from '@/components/NVFP4MicroscalingAnimation';
import Day4MemoryFitAnimation from '@/components/Day4MemoryFitAnimation';
import Day4MicroscalingAnimation from '@/components/Day4MicroscalingAnimation';
import Day5RuntimeStackAnimation from '@/components/Day5RuntimeStackAnimation';
import Day5InferenceMetricsAnimation from '@/components/Day5InferenceMetricsAnimation';
import Day5SpeculativeDecodingAnimation from '@/components/Day5SpeculativeDecodingAnimation';
import Day5EngineChoiceAnimation from '@/components/Day5EngineChoiceAnimation';
import Day6DenseMoEAnimation from '@/components/Day6DenseMoEAnimation';
import HAMiBlastRadiusAnimation from '@/components/HAMiBlastRadiusAnimation';
import HAMiRequestFlowAnimation from '@/components/HAMiRequestFlowAnimation';
import HAMiSlotMathAnimation from '@/components/HAMiSlotMathAnimation';
import DynamicMigLifecycleAnimation from '@/components/DynamicMigLifecycleAnimation';
import MultiGpuSplitModesAnimation from '@/components/MultiGpuSplitModesAnimation';
import MultiGpuTensorSplitAnimation from '@/components/MultiGpuTensorSplitAnimation';
import MultiGpuMemoryFitAnimation from '@/components/MultiGpuMemoryFitAnimation';
import MoeExpertRoutingAnimation from '@/components/MoeExpertRoutingAnimation';
import CodeBlock from '@/components/CodeBlock';

const BLOG_SHORTCODES = {
  '{{llm-request-animation}}': 'llm-request-animation',
  '{{llm-lifecycle-animation}}': 'llm-lifecycle-animation',
  '{{llm-batching-animation}}': 'llm-batching-animation',
  '{{gb10-memory-animation}}': 'gb10-memory-animation',
  '{{nvfp4-microscaling-animation}}': 'nvfp4-microscaling-animation',
  '{{day4-memory-fit-animation}}': 'day4-memory-fit-animation',
  '{{day4-microscaling-animation}}': 'day4-microscaling-animation',
  '{{day5-runtime-stack-animation}}': 'day5-runtime-stack-animation',
  '{{day5-inference-metrics-animation}}': 'day5-inference-metrics-animation',
  '{{day5-speculative-decoding-animation}}': 'day5-speculative-decoding-animation',
  '{{day5-engine-choice-animation}}': 'day5-engine-choice-animation',
  '{{day6-dense-moe-animation}}': 'day6-dense-moe-animation',
  '{{hami-blast-radius-animation}}': 'hami-blast-radius-animation',
  '{{hami-request-flow-animation}}': 'hami-request-flow-animation',
  '{{hami-slot-math-animation}}': 'hami-slot-math-animation',
  '{{dynamic-mig-lifecycle-animation}}': 'dynamic-mig-lifecycle-animation',
  '{{multi-gpu-split-modes-animation}}': 'multi-gpu-split-modes-animation',
  '{{multi-gpu-tensor-split-animation}}': 'multi-gpu-tensor-split-animation',
  '{{multi-gpu-memory-fit-animation}}': 'multi-gpu-memory-fit-animation',
  '{{moe-expert-routing-animation}}': 'moe-expert-routing-animation',
};

function remarkBlogShortcodes() {
  return (tree) => {
    function walk(node, parent, index) {
      const shortcode =
        node.type === 'paragraph' &&
        node.children?.length === 1 &&
        node.children[0].type === 'text'
          ? BLOG_SHORTCODES[node.children[0].value.trim().toLowerCase()]
          : null;

      if (
        parent &&
        shortcode
      ) {
        parent.children[index] = {
          type: 'paragraph',
          data: { hName: shortcode },
          children: [],
        };
        return;
      }

      if (Array.isArray(node.children)) {
        node.children.forEach((child, childIndex) => walk(child, node, childIndex));
      }
    }

    walk(tree, null, null);
  };
}

// Punctuation that must stay on the same line as the inline code next to it.
const CLOSING_PUNCTUATION = /^[.,:;!?)\]'"’”]+/;
const OPENING_PUNCTUATION = /[(\['"‘“]+$/;

// rehype-pretty-code wraps inline code in <span data-rehype-pretty-code-figure> (block code gets a <figure>).
function isInlineCode(node) {
  return (
    node?.type === 'element' &&
    node.tagName === 'span' &&
    node.properties?.['data-rehype-pretty-code-figure'] !== undefined
  );
}

/**
 * Keep an inline code chip on one line with the punctuation right next to it.
 * Inline code is an inline-block (see `.prose-blog :not(pre) > code` in globals.css),
 * so without this the browser may end a line with "(" or start one with ",".
 * The chip and its punctuation go into a <span class="code-glue">, which does not wrap.
 */
function rehypeKeepCodeWithPunctuation() {
  return (tree) => {
    const visit = (node) => {
      if (!Array.isArray(node.children)) return;
      const children = [];
      node.children.forEach((child, i) => {
        if (!isInlineCode(child)) {
          visit(child);
          children.push(child);
          return;
        }
        const glued = [child];
        const prev = children[children.length - 1];
        const opening = prev?.type === 'text' && prev.value.match(OPENING_PUNCTUATION);
        if (opening) {
          prev.value = prev.value.slice(0, -opening[0].length);
          glued.unshift({ type: 'text', value: opening[0] });
        }
        const next = node.children[i + 1];
        const closing = next?.type === 'text' && next.value.match(CLOSING_PUNCTUATION);
        if (closing) {
          next.value = next.value.slice(closing[0].length);
          glued.push({ type: 'text', value: closing[0] });
        }
        children.push(
          glued.length > 1
            ? { type: 'element', tagName: 'span', properties: { className: ['code-glue'] }, children: glued }
            : child
        );
      });
      node.children = children.filter((c) => !(c.type === 'text' && c.value === ''));
    };
    visit(tree);
  };
}

const processor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkBlogShortcodes)
  .use(remarkRehype, { allowDangerousHtml: true })
  // Materialize trusted raw HTML used by existing posts before rendering React.
  .use(rehypeRaw)
  .use(rehypeSlug)
  .use(rehypeAutolinkHeadings, {
    behavior: 'append',
    properties: { className: ['heading-anchor'], ariaLabel: 'Link to this section' },
    content: { type: 'text', value: ' #' },
  })
  .use(rehypePrettyCode, {
    // Always-dark code blocks. High contrast in both light and dark site themes.
    theme: 'github-dark',
    keepBackground: false, // we set the bg in globals.css
    defaultLang: 'plaintext',
  })
  .use(rehypeKeepCodeWithPunctuation)
  .use(rehypeReact, {
    Fragment: prod.Fragment,
    jsx: prod.jsx,
    jsxs: prod.jsxs,
    components: {
      'llm-batching-animation': LLMBatchingAnimation,
      'llm-lifecycle-animation': LLMLifecycleAnimation,
      'llm-request-animation': LLMRequestAnimation,
      'gb10-memory-animation': GB10MemoryAnimation,
      'nvfp4-microscaling-animation': NVFP4MicroscalingAnimation,
      'day4-memory-fit-animation': Day4MemoryFitAnimation,
      'day4-microscaling-animation': Day4MicroscalingAnimation,
      'day5-runtime-stack-animation': Day5RuntimeStackAnimation,
      'day5-inference-metrics-animation': Day5InferenceMetricsAnimation,
      'day5-speculative-decoding-animation': Day5SpeculativeDecodingAnimation,
      'day5-engine-choice-animation': Day5EngineChoiceAnimation,
      'day6-dense-moe-animation': Day6DenseMoEAnimation,
      'hami-blast-radius-animation': HAMiBlastRadiusAnimation,
      'hami-request-flow-animation': HAMiRequestFlowAnimation,
      'hami-slot-math-animation': HAMiSlotMathAnimation,
      'dynamic-mig-lifecycle-animation': DynamicMigLifecycleAnimation,
      'multi-gpu-split-modes-animation': MultiGpuSplitModesAnimation,
      'multi-gpu-tensor-split-animation': MultiGpuTensorSplitAnimation,
      'multi-gpu-memory-fit-animation': MultiGpuMemoryFitAnimation,
      'moe-expert-routing-animation': MoeExpertRoutingAnimation,
      pre: CodeBlock,
    },
  });

/**
 * Convert Hashnode-specific markdown extensions into standard CommonMark
 * so the unified pipeline can parse them.
 *
 * Patterns handled:
 *   ![alt](url align="center")  →  ![alt](url)
 *   %[https://example.com]      →  [https://example.com](https://example.com)
 *   {{...-animation}}           → allow-listed blog visuals
 *   (Hashnode renders %[] as an embed card; we render as a plain link,
 *    which is the safest fallback.)
 */
function preprocessHashnodeMarkdown(md) {
  if (!md) return md;
  // Strip ` align="..."` (and similar attrs) from image markdown.
  // Pattern: ![alt](url SPACE align="X")
  let out = md.replace(
    /(!\[[^\]]*\]\()([^)\s]+)\s+align="[^"]*"\)/g,
    '$1$2)'
  );
  // Hashnode %[url] embed → standard markdown link with the URL as both text and href
  out = out.replace(/%\[([^\]]+)\]/g, '[$1]($1)');
  return out;
}

export async function renderMarkdown(source) {
  const cleaned = preprocessHashnodeMarkdown(source);
  const file = await processor.process(cleaned);
  return file.result;
}
