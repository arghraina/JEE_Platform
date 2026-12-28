import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

import 'katex/dist/katex.min.css';
import './MathText.css';

const prepareMathText = (value) => {
  if (value === null || value === undefined) return '';

  let text = String(value).replace(/\r\n/g, '\n');

  // Convert standard LaTeX delimiters into KaTeX-compatible delimiters.
  text = text
    .replace(/\\\(([\s\S]*?)\\\)/g, '$$$1$$')
    .replace(/\\\[([\s\S]*?)\\\]/g, '$$$$1$$$$');

  // If explicit math delimiters already exist, preserve the author's formatting.
  if (/\$/.test(text)) {
    return text;
  }

  // Automatically format common LaTeX commands even when the database
  // does not contain surrounding dollar signs.
  const latexPattern =
    /\\(?:dfrac|tfrac|frac)\{[^{}]*\}\{[^{}]*\}|\\sqrt(?:\[[^\]]+\])?\{[^{}]*\}|\\(?:alpha|beta|gamma|delta|epsilon|varepsilon|theta|vartheta|lambda|mu|pi|rho|sigma|phi|varphi|omega|Delta|Theta|Lambda|Sigma|Phi|Omega|times|cdot|div|pm|mp|leq|geq|neq|approx|equiv|infty|partial|nabla|sum|prod|int|rightarrow|leftarrow|Rightarrow|Leftarrow|degree|circ|sin|cos|tan|log|ln)\b/g;

  text = text.replace(latexPattern, (match) => `$${match}$`);

  // Automatically format common superscripts and subscripts.
  text = text.replace(
    /([A-Za-z0-9])(\^\{[^{}]+\}|_\{[^{}]+\}|\^[A-Za-z0-9]+|_[A-Za-z0-9]+)/g,
    (_, base, power) => `$${base}${power}$`
  );

  return text;
};

const MathText = ({ children, className = '' }) => {
  const formattedText = prepareMathText(children);

  if (!formattedText) return null;

  return (
    <div className={`math-text ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkMath]}
        rehypePlugins={[[rehypeKatex, { strict: 'ignore' }]]}
      >
        {formattedText}
      </ReactMarkdown>
    </div>
  );
};

export default MathText;