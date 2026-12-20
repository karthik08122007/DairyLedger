import { useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import type { Entry } from "./report";

export function Back({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="back" onClick={onClick}>
      <ArrowLeft size={17} aria-hidden />
      Back
    </button>
  );
}
function route(page: string, id = "", edit?: Entry) {
  return {
    page,
    id,
    edit,
    fields: new Map<string, unknown>(),
    y: 0,
    table: [0, 0],
  };
}
// Browser history contains positions only. Customer details stay in this unlocked session.
export function useNavigation() {
  const [session] = useState(() => crypto.randomUUID());
  const [stack] = useState(() => [route("Quick Sale")]);
  const index = useRef(0);
  const [current, set] = useState(stack[0]);
  function remember() {
    const previous = stack[index.current],
      table = document.querySelector(".body .scroll");
    previous.y = window.scrollY;
    previous.table = [table?.scrollLeft || 0, table?.scrollTop || 0];
  }
  function select(i: number) {
    index.current = i;
    set(stack[i]);
  }
  useLayoutEffect(() => {
    const mode = history.scrollRestoration;
    history.scrollRestoration = "manual";
    history.replaceState({ session, i: 0 }, "");
    function pop(e: PopStateEvent) {
      if (e.state?.session !== session || !stack[e.state.i]) return;
      remember();
      select(e.state.i);
    }
    window.addEventListener("popstate", pop);
    return () => {
      history.scrollRestoration = mode;
      window.removeEventListener("popstate", pop);
    };
  }, [session, stack]);
  useLayoutEffect(() => {
    window.scrollTo(0, current.y);
    document
      .querySelector(".body .scroll")
      ?.scrollTo(current.table[0], current.table[1]);
  }, [current]);
  function go(page: string, id = "", edit?: Entry, replace = false) {
    const i = index.current,
      old = stack[i];
    if (old.page === page && old.id === id && old.edit === edit && !replace) {
      window.scrollTo(0, 0);
      return;
    }
    remember();
    const next = route(page, id, edit);
    if (replace) {
      const prev = stack[i - 1];
      if (prev?.page === page && prev.id === id && !prev.edit) {
        stack[i] = next;
        history.back();
        return;
      }
      stack[i] = next;
      select(i);
      return;
    }
    stack.splice(i + 1, stack.length, next);
    history.pushState({ session, i: i + 1 }, "");
    select(i + 1);
  }
  function back() {
    if (index.current > 0) history.back();
    else go("Dashboard", "", undefined, true);
  }
  return { current, go, back };
}
