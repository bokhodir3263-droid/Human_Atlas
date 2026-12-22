// Human Atlas, 2026-12-19. GPL-3.0-or-later.
import { Component, type ReactNode } from 'react';
import { route } from './AtlasLinks';
export class SceneGuard extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="h-full flex flex-col items-center justify-center gap-3 p-6 text-center">
        <h2 className="text-xl font-serif">3D view unavailable</h2>
        <p className="max-w-sm text-sm">
          The model could not load. Check WebGL support or reload this view. Study profiles and CT sections are
          still available.
        </p>
        <button
          onClick={() => window.location.reload()}
          className="rounded border border-atlas-border px-3 py-2 bg-atlas-panel"
        >
          Retry 3D
        </button>
        <a className="underline text-atlas-teal" target="_top" href={route('sections/F/chest')}>
          Open CT sections
        </a>
      </div>
    );
  }
}
