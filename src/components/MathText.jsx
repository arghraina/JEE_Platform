import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';

import 'katex/dist/katex.min.css';
import './MathText.css';

// Commands commonly used in JEE Mathematics, Physics and Chemistry.
const LATEX_COMMANDS = [
  // Fractions and roots
  'frac', 'dfrac', 'tfrac', 'cfrac', 'sqrt',

  // Text and formatting
  'text', 'mathrm', 'mathbf', 'mathit', 'mathbb',
  'mathcal', 'mathfrak', 'boldsymbol', 'operatorname',

  // Greek alphabets
  'alpha', 'beta', 'gamma', 'delta', 'epsilon',
  'varepsilon', 'zeta', 'eta', 'theta', 'vartheta',
  'iota', 'kappa', 'lambda', 'mu', 'nu', 'xi',
  'pi', 'varpi', 'rho', 'varrho', 'sigma',
  'varsigma', 'tau', 'upsilon', 'phi', 'varphi',
  'chi', 'psi', 'omega',

  'Gamma', 'Delta', 'Theta', 'Lambda', 'Xi',
  'Pi', 'Sigma', 'Upsilon', 'Phi', 'Psi', 'Omega',

  // Mathematical operators
  'times', 'cdot', 'div', 'pm', 'mp',
  'ast', 'star', 'circ', 'bullet',
  'oplus', 'otimes', 'odot',

  // Relations
  'leq', 'le', 'geq', 'ge', 'neq', 'ne',
  'approx', 'simeq', 'cong', 'equiv',
  'propto', 'sim', 'll', 'gg',

  // Calculus
  'partial', 'nabla', 'infty', 'int',
  'iint', 'iiint', 'oint', 'sum', 'prod',
  'lim', 'infty', 'prime',

  // Trigonometry and functions
  'sin', 'cos', 'tan', 'cot', 'sec', 'csc',
  'arcsin', 'arccos', 'arctan',
  'sinh', 'cosh', 'tanh',
  'log', 'ln', 'exp', 'max', 'min',

  // Vectors and notation
  'vec', 'hat', 'widehat', 'overrightarrow',
  'overleftarrow', 'overline', 'underline',
  'bar', 'dot', 'ddot', 'tilde', 'widetilde',

  // Arrows
  'rightarrow', 'leftarrow', 'leftrightarrow',
  'Rightarrow', 'Leftarrow', 'Leftrightarrow',
  'longrightarrow', 'longleftarrow',
  'mapsto', 'uparrow', 'downarrow',

  // Sets and logic
  'in', 'notin', 'subset', 'subseteq',
  'supset', 'supseteq', 'cup', 'cap',
  'emptyset', 'varnothing', 'forall',
  'exists', 'neg', 'land', 'lor',

  // Other symbols
  'degree', 'angle', 'perp', 'parallel',
  'therefore', 'because', 'vdots', 'cdots',
  'ldots', 'dots', 'quad', 'qquad',

  // Chemistry-related notation
  'rightarrow', 'rightleftharpoons',
  'leftrightharpoons', 'xrightarrow',
  'xleftarrow'
];

const COMMAND_PATTERN = new RegExp(
  `\\\\\\\\(?:${LATEX_COMMANDS.join('|')})(?![a-zA-Z])`
);

// Detect LaTeX commands, mathematical notation and environments.
const hasMathNotation = (text) => {
  return (
    COMMAND_PATTERN.test(text) ||
    /\\(?:begin|end)\{(?:matrix|pmatrix|bmatrix|vmatrix|cases|aligned|array)\}/.test(text) ||
    /\\(?:ce|pu)\{/.test(text) ||
    /(?:\^\{[^}]+\}|_\{[^}]+\})/.test(text)
  );
};

// Check whether a line contains a matrix or other display environment.
const isDisplayMath = (text) => {
  return /\\begin\{(?:matrix|pmatrix|bmatrix|vmatrix|cases|aligned|array)\}/.test(text);
};

// Convert common chemistry notation into readable Unicode where possible.
const formatChemistry = (text) => {
  return text
    .replace(/\\ce\{([^{}]+)\}/g, '$1')
    .replace(/\\pu\{([^{}]+)\}/g, '$1');
};


// NEW: Automatically convert complicated inline equations
// into display equations without affecting shorter expressions.

const improveInlineMath = (text) => {

  return text.replace(
    /(^|[^$])\$([^$\n]+)\$(?!\$)/g,
    (match, prefix, formula) => {

      const expression = formula.trim();

      const isComplex =
        /\\(?:frac|dfrac|tfrac|cfrac|int|iint|iiint|sum|prod|sqrt|begin|left|right|overline|underbrace|overbrace)/.test(expression);

      const shouldDisplay =
        expression.length >= 90 ||
        (expression.length >= 55 && isComplex);

      if (!shouldDisplay) {
        return match;
      }

      return `${prefix}\n\n$$\n${expression}\n$$\n\n`;
    }
  );
};


// Prepare mathematical text before rendering.
const prepareMathText = (value) => {

  if (value === null || value === undefined) {
    return '';
  }

  let text = String(value)
    .replace(/\r\n/g, '\n')
    .trim();

  if (!text) {
    return '';
  }

  // Remove accidental Markdown code fences and backticks.
  text = text
    .replace(/```(?:latex|tex|math)?/gi, '')
    .replace(/```/g, '')
    .replace(/`([^`]+)`/g, '$1');

  // Convert LaTeX inline and display delimiters.
  text = text
    .replace(/\\\(([\s\S]*?)\\\)/g, (_, formula) => `$${formula}$`)
    .replace(/\\\[([\s\S]*?)\\\]/g, (_, formula) => `$$${formula}$$`);

  // NEW: Improve long inline equations before preserving
  // explicitly formatted mathematical expressions.
  text = improveInlineMath(text);

  // Preserve expressions that already have explicit math delimiters.
  if (/\$\$[\s\S]*?\$\$|\$[^$\n]+\$/.test(text)) {
    return text;
  }

  // Process each line independently so normal paragraphs remain readable.
  const lines = text.split('\n');

  const formattedLines = lines.map((line) => {

    const trimmed = line.trim();

    if (!trimmed) {
      return '';
    }

    // Preserve ordinary text without unnecessary mathematical formatting.
    if (!hasMathNotation(trimmed)) {
      return formatChemistry(trimmed);
    }

    const expression = formatChemistry(trimmed);

    // Matrix and aligned environments need display math.
    if (isDisplayMath(expression)) {
      return `$$${expression}$$`;
    }

    // Short mathematical expressions, including MCQ options,
    // are rendered as a complete expression.
    if (expression.length <= 350) {
      return `$${expression}$`;
    }

    // Longer mathematical lines are also rendered in display mode.
    return `$$${expression}$$`;

  });

  return formattedLines.join('\n');
};


const MathText = ({ children, className = '' }) => {

  const formattedText = prepareMathText(children);

  if (!formattedText) {
    return null;
  }

  return (
    <div className={`math-text ${className}`}>

      <ReactMarkdown
        remarkPlugins={[remarkMath]}
        rehypePlugins={[
          [rehypeKatex, { strict: 'ignore' , macros: { '\\frac': '\\dfrac' }}]
        ]}
      >
        {formattedText}
      </ReactMarkdown>

    </div>
  );
};

export default MathText;