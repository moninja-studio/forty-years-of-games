import { StatusBar } from 'expo-status-bar';
import { StudioGame } from './src/ui/StudioGame';

export default function App() {
  return (
    <>
      <StudioGame />
      <StatusBar style="dark" />
    </>
  );
}
