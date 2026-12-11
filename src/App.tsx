import { AppErrorBoundary } from './app/AppErrorBoundary';
import { AppRouter } from './app/AppRouter';

export default function App() {
  return <AppErrorBoundary><AppRouter /></AppErrorBoundary>;
}

