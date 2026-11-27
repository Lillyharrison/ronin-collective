import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { CalculatorPanel } from "./CalculatorPanel";

describe("CalculatorPanel", () => {
  it("shows not set instead of crashing when contract values are blank", () => {
    render(<CalculatorPanel personName="Ana" stats={{ daysWorked: 3, daysExpected: null, hoursWorked: 20, hoursExpected: null, leaveTakenYTD: 1, leaveAllowance: null } as never} />);
    expect(screen.getAllByText(/not set/).length).toBe(3);
  });
});
