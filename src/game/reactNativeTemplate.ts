import type { PhysicsConfig } from './types';

export type RnFileKey = 'App.tsx' | 'physics.ts' | 'package.json';

export function getReactNativeFiles(config: PhysicsConfig): Record<RnFileKey, string> {
  return {
    'App.tsx': `import React, { useRef, useState } from 'react';
import { Dimensions, Pressable, StyleSheet, Text, View } from 'react-native';
import { GameEngine } from 'react-native-game-engine';
import { createEntities, physicsSystem } from './physics';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');

export default function App() {
  const engineRef = useRef<GameEngine | null>(null);
  const [running, setRunning] = useState(false);
  const [score, setScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);

  const handleEvent = (event: { type: string }) => {
    if (event.type === 'score') {
      setScore((prev) => prev + 1);
    } else if (event.type === 'game-over') {
      setRunning(false);
      setGameOver(true);
    }
  };

  const handleRestart = () => {
    setScore(0);
    setGameOver(false);
    setRunning(true);
    engineRef.current?.swap(createEntities(SCREEN_W, SCREEN_H));
  };

  return (
    <View style={styles.container}>
      <GameEngine
        ref={engineRef}
        style={styles.gameContainer}
        systems={[physicsSystem]}
        entities={createEntities(SCREEN_W, SCREEN_H)}
        running={running}
        onEvent={handleEvent}
      />

      <Text style={styles.scoreText}>{score}</Text>

      {!running && !gameOver && (
        <Pressable style={styles.overlay} onPress={() => setRunning(true)}>
          <Text style={styles.title}>Floppy Bird</Text>
          <Text style={styles.subtitle}>Tap anywhere to fly</Text>
        </Pressable>
      )}

      {gameOver && (
        <View style={styles.overlay}>
          <Text style={styles.title}>Game Over</Text>
          <Text style={styles.subtitle}>Score: {score}</Text>
          <Pressable style={styles.button} onPress={handleRestart}>
            <Text style={styles.buttonText}>Play Again</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#56B8C9' },
  gameContainer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  scoreText: {
    position: 'absolute',
    top: 56,
    alignSelf: 'center',
    fontSize: 48,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.35)',
  },
  title: { fontSize: 36, fontWeight: '700', color: '#FFFFFF', marginBottom: 8 },
  subtitle: { fontSize: 18, color: '#F8FAFC', marginBottom: 24 },
  button: {
    backgroundColor: '#FACC15',
    paddingHorizontal: 28,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#1E293B',
  },
  buttonText: { fontSize: 16, fontWeight: '700', color: '#0F172A' },
});
`,
    'physics.ts': `import React from 'react';
import { View } from 'react-native';
import Matter from 'matter-js';

export const PHYSICS_CONFIG = {
  gravity: ${config.gravity.toFixed(2)},
  flapImpulse: ${config.flapImpulse.toFixed(2)},
  pipeSpeed: ${config.pipeSpeed.toFixed(2)},
  pipeGap: ${Math.round(config.pipeGap)},
};

const BIRD_SIZE = 32;
const PIPE_WIDTH = 64;

const BirdView = ({ body }: { body: Matter.Body }) => {
  const x = body.position.x - BIRD_SIZE / 2;
  const y = body.position.y - BIRD_SIZE / 2;
  return (
    <View
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: BIRD_SIZE,
        height: BIRD_SIZE,
        borderRadius: BIRD_SIZE / 2,
        backgroundColor: '#FACC15',
        borderWidth: 2.5,
        borderColor: '#1E293B',
      }}
    />
  );
};

const BoxView = ({
  body,
  color,
}: {
  body: Matter.Body;
  color: string;
}) => {
  const width = body.bounds.max.x - body.bounds.min.x;
  const height = body.bounds.max.y - body.bounds.min.y;
  return (
    <View
      style={{
        position: 'absolute',
        left: body.position.x - width / 2,
        top: body.position.y - height / 2,
        width,
        height,
        backgroundColor: color,
        borderWidth: 2,
        borderColor: '#1E293B',
      }}
    />
  );
};

export function createEntities(width: number, height: number) {
  const engine = Matter.Engine.create({ enableSleeping: false });
  engine.gravity.y = PHYSICS_CONFIG.gravity;

  const bird = Matter.Bodies.circle(width * 0.28, height * 0.45, BIRD_SIZE / 2, {
    label: 'bird',
  });
  const floor = Matter.Bodies.rectangle(width / 2, height - 42, width, 84, {
    label: 'floor',
    isStatic: true,
  });

  const gapY = height * 0.45;
  const topHeight = gapY - PHYSICS_CONFIG.pipeGap / 2;
  const bottomTop = gapY + PHYSICS_CONFIG.pipeGap / 2;
  const bottomHeight = height - 84 - bottomTop;

  const pipeTop = Matter.Bodies.rectangle(width + 60, topHeight / 2, PIPE_WIDTH, topHeight, {
    label: 'pipe',
    isStatic: true,
  });
  const pipeBottom = Matter.Bodies.rectangle(
    width + 60,
    bottomTop + bottomHeight / 2,
    PIPE_WIDTH,
    bottomHeight,
    { label: 'pipe', isStatic: true },
  );

  Matter.World.add(engine.world, [bird, floor, pipeTop, pipeBottom]);

  return {
    physics: { engine, world: engine.world, screenW: width, screenH: height, scored: false },
    bird: { body: bird, renderer: BirdView },
    floor: { body: floor, color: '#73BF2E', renderer: BoxView },
    pipeTop: { body: pipeTop, color: '#63C132', renderer: BoxView },
    pipeBottom: { body: pipeBottom, color: '#63C132', renderer: BoxView },
  };
}

export function physicsSystem(
  entities: Record<string, any>,
  { touches, time, dispatch }: { touches: Array<{ type: string }>; time: { delta: number }; dispatch: (e: { type: string }) => void },
) {
  const { engine, screenW } = entities.physics;
  const bird: Matter.Body = entities.bird.body;

  touches
    .filter((t) => t.type === 'press')
    .forEach(() => {
      Matter.Body.setVelocity(bird, { x: 0, y: -PHYSICS_CONFIG.flapImpulse });
    });

  const dtScale = Math.min(time.delta, 32) / (1000 / 60);
  const dx = -PHYSICS_CONFIG.pipeSpeed * dtScale;

  Matter.Body.translate(entities.pipeTop.body, { x: dx, y: 0 });
  Matter.Body.translate(entities.pipeBottom.body, { x: dx, y: 0 });

  if (!entities.physics.scored && entities.pipeTop.body.position.x < bird.position.x) {
    entities.physics.scored = true;
    dispatch({ type: 'score' });
  }

  if (entities.pipeTop.body.position.x < -PIPE_WIDTH) {
    entities.physics.scored = false;
    Matter.Body.setPosition(entities.pipeTop.body, {
      x: screenW + PIPE_WIDTH,
      y: entities.pipeTop.body.position.y,
    });
    Matter.Body.setPosition(entities.pipeBottom.body, {
      x: screenW + PIPE_WIDTH,
      y: entities.pipeBottom.body.position.y,
    });
  }

  Matter.Engine.update(engine, Math.min(time.delta, 16.666));

  if (Matter.Collision.collides(bird, entities.pipeTop.body) ||
      Matter.Collision.collides(bird, entities.pipeBottom.body) ||
      Matter.Collision.collides(bird, entities.floor.body)) {
    dispatch({ type: 'game-over' });
  }

  return entities;
}
`,
    'package.json': `{
  "name": "floppy-bird-mobile",
  "version": "1.0.0",
  "main": "node_modules/expo/AppEntry.js",
  "scripts": {
    "start": "expo start",
    "android": "expo start --android",
    "ios": "expo start --ios"
  },
  "dependencies": {
    "expo": "~52.0.0",
    "matter-js": "^0.20.0",
    "react": "18.3.1",
    "react-native": "0.76.5",
    "react-native-game-engine": "^1.2.0"
  },
  "devDependencies": {
    "@types/matter-js": "^0.19.6",
    "@types/react": "~18.3.12",
    "typescript": "^5.3.3"
  }
}
`,
  };
}
