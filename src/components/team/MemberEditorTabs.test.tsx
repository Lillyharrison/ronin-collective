import { useState } from "react";
import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemberAccessTab, MemberHomeTab, MemberHousesTab } from "./MemberEditorTabs";
import type { SectionPermissions } from "./teamConstants";
function Access() {
  const [perms, setPerms] = useState<SectionPermissions>({});
  const [openGroup, setOpenGroup] = useState<string | null>("core");
  return <MemberAccessTab isEN canEdit {...{ perms, setPerms, openGroup, setOpenGroup }} clockAfterAdding />;
}
describe("shared member controls", () => {
  it("opens one group, saves draft visibility and clears it when the group is off", async () => {
    render(<Access />);
    fireEvent.click(screen.getByRole("button", { name: /^Schedule/ }));
    expect(screen.queryByRole("button", { name: "Messages access level" })).not.toBeInTheDocument();
    expect(screen.queryByRole("switch", { name: "Appears on the roster" })).not.toBeInTheDocument();
    expect(screen.queryByRole("switch", { name: "Clock in and out on site" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("switch", { name: "All of Schedule" }));
    fireEvent.click(screen.getByRole("switch", { name: "Can see draft weeks" }));
    expect(screen.getByRole("switch", { name: "Can see draft weeks" })).toBeChecked();
    fireEvent.click(screen.getByRole("switch", { name: "All of Schedule" }));
    expect(screen.queryByRole("switch", { name: "Can see draft weeks" })).not.toBeInTheDocument();
  });
  it("chooser offers only baseline shortcuts with no access", () => {
    function Home() {
      const [quickActions, setQuickActions] = useState<string[]>([]);
      const [choosingShortcut, setChoosingShortcut] = useState(false);
      return <MemberHomeTab isEN canEdit perms={{}} {...{ quickActions, setQuickActions, choosingShortcut, setChoosingShortcut }} />;
    }
    render(<Home />);
    fireEvent.click(screen.getByRole("button", { name: "Add shortcut" }));
    expect(screen.queryByRole("button", { name: "Request something" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Home/ }));
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove Home" }));
    expect(screen.queryByRole("button", { name: "Remove Home" })).not.toBeInTheDocument();
  });
  it("house search preserves selections outside the search", () => {
    function Houses() {
      const [assignedProps, setAssignedProps] = useState<string[]>([]);
      const [houseSearch, setHouseSearch] = useState("");
      const properties = Array.from({ length: 16 }, (_, i) => ({ id: String(i), name: `House ${i}` }));
      return <MemberHousesTab isEN canEdit {...{ properties, assignedProps, setAssignedProps, houseSearch, setHouseSearch }} />;
    }
    render(<Houses />);
    fireEvent.click(screen.getByRole("button", { name: "House 5" }));
    fireEvent.change(screen.getByPlaceholderText("Search houses"), { target: { value: "House 12" } });
    expect(screen.queryByRole("button", { name: "House 5" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "House 12" }));
    fireEvent.change(screen.getByPlaceholderText("Search houses"), { target: { value: "" } });
    expect(screen.getByRole("button", { name: "House 5" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: "House 12" })).toHaveAttribute("aria-pressed", "true");
  });
});
