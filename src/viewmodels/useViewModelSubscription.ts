import { useEffect, useState } from 'react';

import { ViewModel } from './ViewModel';

export function useViewModelSubscription<TState>(viewModel: ViewModel<TState>): void {
  const [, notify] = useState(0);

  useEffect(() => {
    return viewModel.subscribe(() => {
      notify((version) => version + 1);
    });
  }, [viewModel]);
}
