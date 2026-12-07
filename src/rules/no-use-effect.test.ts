import { RuleTester } from "oxlint/plugins-dev";

import { noUseEffectRule } from "./no-use-effect.ts";

const tester = new RuleTester({ languageOptions: { parserOptions: { lang: "tsx" } } });

const effect = { messageId: "effect" };

tester.run("luxonis-rules/no-use-effect", noUseEffectRule, {
  valid: [
    "import { useState } from 'react'; const [a] = useState(0);",
    "import { useEffect } from './effects'; useEffect(() => {});",
    "const value = React.useState(0);",
  ],
  invalid: [
    { name: "each call counts", code: "import { useEffect } from 'react'; useEffect(() => {}, []); useEffect(() => {}, [a]);", errors: [effect, effect] },
    { name: "layout effect", code: "import { useLayoutEffect } from 'react'; useLayoutEffect(() => {});", errors: [effect] },
    { name: "renamed import", code: "import { useEffect as onMount } from 'react'; onMount(() => {});", errors: [effect] },
    { name: "namespace member", code: "React.useEffect(() => {}, []);", errors: [effect] },
  ],
});
