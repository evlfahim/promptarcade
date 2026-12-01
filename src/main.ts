import './ui/styles.css';
import { createGame } from './ui/controller';

const root = document.getElementById('app');
if (!root) throw new Error('missing #app');

createGame(root);
