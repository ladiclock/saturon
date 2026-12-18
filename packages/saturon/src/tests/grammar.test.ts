import { Color } from "../Color.js";
import { buildCalcGrammar, colorGrammar, sharedGrammar } from "../grammar/index.js";
import { isValidMath, tokenizeMath } from "../calc.js";
import type { CalcValue } from "../math.js";

describe("Grammars", () => {
    it("keeps color, calculation and shared productions separate", () => {
        expect(colorGrammar).toContain("<color> =");
        expect(colorGrammar).not.toContain("<calc-sum> =");
        expect(buildCalcGrammar()).toContain("<calc-sum> =");
        expect(sharedGrammar).toContain("<alpha-value> =");
    });

    it("generates one rule per registered math function", () => {
        const grammar = buildCalcGrammar();
        for (const fn of ["calc", "min", "max", "clamp", "round", "mod", "rem", "sin", "atan2", "hypot", "sign"]) {
            expect(grammar).toContain(`<calc-fn-${fn}> =`);
        }
    });
});

describe("Calculation validation", () => {
    it("no longer skips calc() contents", () => {
        expect(Color.isValid("rgb(calc(1 + 1) 0 0)")).toBe(true);
        expect(Color.isValid("rgb(calc(1px) 0 0)")).toBe(false);
        expect(Color.isValid("rgb(calc(1 + 1%) 0 0)")).toBe(false);
        expect(Color.isValid("rgb(calc(foo) 0 0)")).toBe(false);
        expect(Color.isValid("rgb(calc() 0 0)")).toBe(false);
    });

    it("enforces the whitespace rule around + and -", () => {
        expect(Color.isValid("rgb(calc(1+1) 0 0)")).toBe(false);
        expect(Color.isValid("rgb(calc(1 +1) 0 0)")).toBe(false);
        expect(Color.isValid("rgb(calc(2*3) 0 0)")).toBe(true);
    });

    it("only allows the origin color's channel keywords in relative colors", () => {
        expect(Color.isValid("hsl(from red calc(h + 90) s l)")).toBe(true);
        expect(Color.isValid("hsl(from red calc(r + 90) s l)")).toBe(false);
        expect(Color.isValid("hsl(from red calc(h + 1deg) s l)")).toBe(false);
        expect(Color.isValid("alpha(from red / calc(r * 0.5))")).toBe(false);
    });

    it("accepts every math function, not only calc()", () => {
        expect(Color.isValid("rgb(min(10, 20) clamp(0, 5, 10) round(up, 1.2, 1))")).toBe(true);
        expect(Color.isValid("rgb(min(1, 1deg) 0 0)")).toBe(false);
        expect(Color.isValid("color(srgb sin(1) cos(1) 0)")).toBe(true);
    });

    it("types percentages mixed with lengths only for <length-percentage>", () => {
        expect(isValidMath("calc(10px + 5%)", "length-percentage")).toBe(true);
        expect(isValidMath("calc(10px + 5%)", "length")).toBe(false);
        expect(isValidMath("calc(10px + 5%)", "number")).toBe(false);
    });

    it("tokenizes signs, units and operators", () => {
        // prettier-ignore
        expect(tokenizeMath("calc(1px + -2.5e3deg*3 - --x)")).toEqual([
        "calc", "(", "1px", "+", "-2.5e3deg", "*", "3", "-", "--x", ")",
    ]);
    });
});

describe("Math registry", () => {
    afterAll(() => {
        Color.unregister("math-functions", ["double"]);
        Color.unregister("math-constants", ["tau"]);
        Color.unregister("math-units", ["furlong"]);
    });

    it("lets extensions register functions, constants and units", () => {
        Color.register("math-functions", [
            {
                name: "double",
                value: {
                    args: "<calc-sum>",
                    evaluate: ([arg]) => {
                        const { value, type } = arg as CalcValue;
                        return { value: value * 2, type };
                    },
                },
            },
        ]);
        Color.register("math-constants", [{ name: "tau", value: Math.PI * 2 }]);
        Color.register("math-units", [{ name: "furlong", value: { type: "length", factor: 760 } }]);

        expect(Color.from("rgb(double(21) 0 0)").coords[0]).toBe(42);
        expect(Color.isValid("rgb(double(1px) 0 0)")).toBe(false);
        expect(Color.from("rgb(calc(tau * 10) 0 0)").coords[0]).toBeCloseTo(62.83185, 4);
        expect(Color.isValid("rgb(calc(1furlong / 1px) 0 0)")).toBe(true);
    });
});
