import React, { useRef, useEffect, useMemo, useState } from 'react';
import { Canvas, useThree, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

// ======================================
// CAMERA CONTROLS
// ======================================

function CameraController({ joystick, look }) {
  const { camera, gl } = useThree();

  const keys = useRef({});
  const yaw = useRef(0);
  const pitch = useRef(0.5);
  const rightMouse = useRef(false);

  useEffect(() => {
    const down = (e) => {
      keys.current[e.code] = true;
    };

    const up = (e) => {
      keys.current[e.code] = false;
    };

    const mouseDown = (e) => {
      if (e.button === 2) rightMouse.current = true;
    };

    const mouseUp = (e) => {
      if (e.button === 2) rightMouse.current = false;
    };

    const contextMenu = (e) => e.preventDefault();

    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('mousedown', mouseDown);
    window.addEventListener('mouseup', mouseUp);
    window.addEventListener('contextmenu', contextMenu);

    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('mousedown', mouseDown);
      window.removeEventListener('mouseup', mouseUp);
      window.removeEventListener('contextmenu', contextMenu);
    };
  }, []);

  useEffect(() => {
    const canvas = gl.domElement;

    const mouseMove = (e) => {
      if (!rightMouse.current) return;

      yaw.current -= e.movementX * 0.003;
      pitch.current -= e.movementY * 0.003;

      pitch.current = THREE.MathUtils.clamp(
        pitch.current,
        -Math.PI / 2 + 0.01,
        Math.PI / 2 - 0.01
      );
    };

    canvas.addEventListener('mousemove', mouseMove);

    return () => canvas.removeEventListener('mousemove', mouseMove);
  }, [gl]);

  useFrame((_, delta) => {
    const speed = 12 * Math.min(delta, 0.05);

    yaw.current -= look.current.x * 0.004;
    pitch.current -= look.current.y * 0.004;

    look.current.x = 0;
    look.current.y = 0;

    pitch.current = THREE.MathUtils.clamp(
      pitch.current,
      -Math.PI / 2 + 0.01,
      Math.PI / 2 - 0.01
    );

    camera.rotation.order = 'YXZ';
    camera.rotation.y = yaw.current;
    camera.rotation.x = pitch.current;

    const forward = new THREE.Vector3();
    camera.getWorldDirection(forward);

    const right = new THREE.Vector3(
      Math.cos(yaw.current),
      0,
      -Math.sin(yaw.current)
    );

    const movement = new THREE.Vector3();

    const w = keys.current['KeyW'] && rightMouse.current;
    const s = keys.current['KeyS'] && rightMouse.current;
    const a = keys.current['KeyA'] && rightMouse.current;
    const d = keys.current['KeyD'] && rightMouse.current;

    if (w) movement.add(forward);
    if (s) movement.sub(forward);
    if (a) movement.sub(right);
    if (d) movement.add(right);

    if (joystick.current.y < -0.1) {
      movement.add(forward.clone().multiplyScalar(-joystick.current.y));
    }

    if (joystick.current.y > 0.1) {
      movement.sub(forward.clone().multiplyScalar(joystick.current.y));
    }

    movement.add(right.clone().multiplyScalar(joystick.current.x));

    if (movement.length() > 1) movement.normalize();

    camera.position.addScaledVector(movement, speed);
  });

  return null;
}

// ======================================
// STUDDED FLOOR
// ======================================

function Platform() {
  const studs = [];

  const spacing = 4;
  const count = 37;

  for (let x = -count; x <= count; x++) {
    for (let z = -count; z <= count; z++) {
      studs.push([x * spacing, -0.097, z * spacing]);
    }
  }

  return (
    <group>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.1, 0]}
        receiveShadow
      >
        <planeGeometry args={[300, 300]} />
        <meshStandardMaterial color="#ffffff" roughness={1} />
      </mesh>

      <StudInstances positions={studs} />
    </group>
  );
}

function StudInstances({ positions }) {
  const meshRef = useRef();

  useEffect(() => {
    if (!meshRef.current) return;

    const dummy = new THREE.Object3D();

    positions.forEach((position, index) => {
      dummy.position.set(...position);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();

      meshRef.current.setMatrixAt(index, dummy.matrix);
    });

    meshRef.current.instanceMatrix.needsUpdate = true;
  }, [positions]);

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, positions.length]}
    >
      <cylinderGeometry args={[0.65, 0.65, 0.006, 20]} />
      <meshStandardMaterial color="#e8e8e8" roughness={1} />
    </instancedMesh>
  );
}

// ======================================
// ROBLOX SMILE FACE
// ======================================

function useSmileTexture() {
  return useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;

    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#202020';

    // Left eye
    ctx.beginPath();
    ctx.arc(82, 43, 9, 0, Math.PI * 2);
    ctx.fill();

    // Right eye
    ctx.beginPath();
    ctx.arc(174, 43, 9, 0, Math.PI * 2);
    ctx.fill();

    // Smile
    ctx.strokeStyle = '#202020';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';

    ctx.beginPath();
    ctx.moveTo(91, 70);
    ctx.quadraticCurveTo(128, 111, 165, 70);
    ctx.stroke();

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;

    return texture;
  }, []);
}

// ======================================
// CLICKABLE R6 BODY PART
// ======================================

function BodyPart({
  name,
  position,
  size,
  selected,
  onSelect,
  children
}) {
  const isSelected = selected === name;

  return (
    <mesh
      position={position}
      castShadow
      receiveShadow
      onClick={(e) => {
        e.stopPropagation();
        onSelect(name);
      }}
    >
      <boxGeometry args={size} />

      <meshStandardMaterial
        color="#999999"
        roughness={0.85}
      />

      {isSelected && (
        <lineSegments scale={[1.015, 1.015, 1.015]}>
          <edgesGeometry
            args={[new THREE.BoxGeometry(...size)]}
          />
          <lineBasicMaterial
            color="#55ccff"
            linewidth={2}
            depthTest={false}
          />
        </lineSegments>
      )}

      {children}
    </mesh>
  );
}

// ======================================
// R6 ROBLOX CHARACTER
// ======================================

function R6Character() {
  const [selected, setSelected] = useState(null);
  const smileTexture = useSmileTexture();

  return (
    <group>
      {/* LEFT LEG */}
      <BodyPart
        name="Left Leg"
        position={[-0.5, 0.9, 0]}
        size={[1, 2, 1]}
        selected={selected}
        onSelect={setSelected}
      />

      {/* RIGHT LEG */}
      <BodyPart
        name="Right Leg"
        position={[0.5, 0.9, 0]}
        size={[1, 2, 1]}
        selected={selected}
        onSelect={setSelected}
      />

      {/* TORSO */}
      <BodyPart
        name="Torso"
        position={[0, 2.9, 0]}
        size={[2, 2, 1]}
        selected={selected}
        onSelect={setSelected}
      />

      {/* LEFT ARM */}
      <BodyPart
        name="Left Arm"
        position={[-1.5, 2.9, 0]}
        size={[1, 2, 1]}
        selected={selected}
        onSelect={setSelected}
      />

      {/* RIGHT ARM */}
      <BodyPart
        name="Right Arm"
        position={[1.5, 2.9, 0]}
        size={[1, 2, 1]}
        selected={selected}
        onSelect={setSelected}
      />

      {/* HEAD */}
      <BodyPart
        name="Head"
        position={[0, 4.5, 0]}
        size={[1.2, 1.2, 1.2]}
        selected={selected}
        onSelect={setSelected}
      >
        {/* SMILE FACE ON FRONT */}
        <mesh position={[0, 0, 0.606]}>
          <planeGeometry args={[0.8, 0.4]} />
          <meshBasicMaterial
            map={smileTexture}
            transparent
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
      </BodyPart>
    </group>
  );
}

// ======================================
// MAIN WORLD
// ======================================

export default function World() {
  const joystick = useRef({ x: 0, y: 0 });
  const look = useRef({ x: 0, y: 0 });

  const stickRef = useRef(null);
  const joystickPointer = useRef(null);
  const lookPointer = useRef(null);
  const previousLook = useRef({ x: 0, y: 0 });

  const updateJoystick = (e) => {
    if (!stickRef.current) return;

    const rect = stickRef.current.getBoundingClientRect();

    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);

    const max = rect.width * 0.32;
    const distance = Math.hypot(dx, dy);
    const scale = distance > max ? max / distance : 1;

    const x = dx * scale;
    const y = dy * scale;

    joystick.current = {
      x: x / max,
      y: y / max
    };

    const stick = stickRef.current.querySelector('.joystick-stick');

    if (stick) {
      stick.style.transform = `translate(${x}px, ${y}px)`;
    }
  };

  const startJoystick = (e) => {
    e.preventDefault();
    joystickPointer.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateJoystick(e);
  };

  const moveJoystick = (e) => {
    if (joystickPointer.current !== e.pointerId) return;
    updateJoystick(e);
  };

  const stopJoystick = (e) => {
    if (joystickPointer.current !== e.pointerId) return;

    joystickPointer.current = null;
    joystick.current = { x: 0, y: 0 };

    const stick = stickRef.current?.querySelector('.joystick-stick');

    if (stick) {
      stick.style.transform = 'translate(0px, 0px)';
    }
  };

  const startLook = (e) => {
    if (e.pointerType === 'mouse') return;

    e.preventDefault();
    lookPointer.current = e.pointerId;

    previousLook.current = {
      x: e.clientX,
      y: e.clientY
    };

    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const moveLook = (e) => {
    if (lookPointer.current !== e.pointerId) return;

    e.preventDefault();

    look.current.x += e.clientX - previousLook.current.x;
    look.current.y += e.clientY - previousLook.current.y;

    previousLook.current = {
      x: e.clientX,
      y: e.clientY
    };
  };

  const stopLook = (e) => {
    if (lookPointer.current === e.pointerId) {
      lookPointer.current = null;
    }
  };

  return (
    <div className="world">
      <Canvas
        camera={{
          position: [0, 8, 14],
          fov: 65,
          near: 0.1,
          far: 1000
        }}
        shadows
        gl={{ antialias: true }}
      >
        <color attach="background" args={['#87CEEB']} />

        <ambientLight intensity={1.1} />

        <directionalLight
          position={[15, 25, 10]}
          intensity={2}
          castShadow
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
          shadow-camera-left={-20}
          shadow-camera-right={20}
          shadow-camera-top={20}
          shadow-camera-bottom={-20}
          shadow-bias={-0.0001}
        />

        <Platform />

        <R6Character />

        <CameraController
          joystick={joystick}
          look={look}
        />
      </Canvas>

      {/* MOBILE JOYSTICK */}
      <div
        className="joystick-zone"
        onPointerDown={startJoystick}
        onPointerMove={moveJoystick}
        onPointerUp={stopJoystick}
        onPointerCancel={stopJoystick}
        ref={stickRef}
      >
        <div className="joystick-base">
          <div className="joystick-stick" />
        </div>
      </div>

      {/* MOBILE CAMERA */}
      <div
        className="camera-zone"
        onPointerDown={startLook}
        onPointerMove={moveLook}
        onPointerUp={stopLook}
        onPointerCancel={stopLook}
      />
    </div>
  );
    }
