import React, { useRef, useEffect, useMemo, useState } from 'react';
import { Canvas, useThree, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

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
    const down = (e) => keys.current[e.code] = true;
    const up = (e) => keys.current[e.code] = false;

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
    const mouseMove = (e) => {
      if (!rightMouse.current) return;

      yaw.current -= e.movementX * 0.003;
      pitch.current -= e.movementY * 0.003;
    };

    gl.domElement.addEventListener('mousemove', mouseMove);

    return () => {
      gl.domElement.removeEventListener('mousemove', mouseMove);
    };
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

    if (keys.current['KeyW'] && rightMouse.current) movement.add(forward);
    if (keys.current['KeyS'] && rightMouse.current) movement.sub(forward);
    if (keys.current['KeyA'] && rightMouse.current) movement.sub(right);
    if (keys.current['KeyD'] && rightMouse.current) movement.add(right);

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
// FLOOR
// ======================================

function Platform() {
  const studs = [];

  for (let x = -37; x <= 37; x++) {
    for (let z = -37; z <= 37; z++) {
      studs.push([x * 4, -0.097, z * 4]);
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
// SMILE
// ======================================

function useSmileTexture() {
  return useMemo(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;

    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#202020';

    ctx.beginPath();
    ctx.arc(76, 40, 12, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(180, 40, 12, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#202020';
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';

    ctx.beginPath();
    ctx.moveTo(65, 68);
    ctx.quadraticCurveTo(128, 130, 191, 68);
    ctx.stroke();

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;

    return texture;
  }, []);
}

// ======================================
// CLICKABLE BODY PARTS
// ======================================

function BodyPart({
  name,
  position,
  size,
  radius,
  selected,
  onSelect,
  children
}) {
  const geometry = useMemo(
    () => new RoundedBoxGeometry(
      size[0], size[1], size[2], 4, radius
    ),
    [size, radius]
  );

  const outlineGeometry = useMemo(
    () => new THREE.EdgesGeometry(geometry),
    [geometry]
  );

  const isSelected = selected === name;

  return (
    <mesh
      position={position}
      geometry={geometry}
      castShadow
      receiveShadow
      onPointerDown={(e) => {
        e.stopPropagation();
        onSelect(name);
      }}
    >
      <meshStandardMaterial
        color="#999999"
        roughness={0.85}
      />

      {isSelected && (
        <lineSegments
          geometry={outlineGeometry}
          scale={[1.015, 1.015, 1.015]}
          renderOrder={10}
        >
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
// R6 CHARACTER
// ======================================

function R6Character() {
  const [selected, setSelected] = useState(null);
  const smileTexture = useSmileTexture();

  return (
    <group>
      <BodyPart
        name="Left Leg"
        position={[-0.5, 0.9, 0]}
        size={[1, 2, 1]}
        radius={0.07}
        selected={selected}
        onSelect={setSelected}
      />

      <BodyPart
        name="Right Leg"
        position={[0.5, 0.9, 0]}
        size={[1, 2, 1]}
        radius={0.07}
        selected={selected}
        onSelect={setSelected}
      />

      <BodyPart
        name="Torso"
        position={[0, 2.9, 0]}
        size={[2, 2, 1]}
        radius={0.09}
        selected={selected}
        onSelect={setSelected}
      />

      <BodyPart
        name="Left Arm"
        position={[-1.5, 2.9, 0]}
        size={[1, 2, 1]}
        radius={0.07}
        selected={selected}
        onSelect={setSelected}
      />

      <BodyPart
        name="Right Arm"
        position={[1.5, 2.9, 0]}
        size={[1, 2, 1]}
        radius={0.07}
        selected={selected}
        onSelect={setSelected}
      />

      <BodyPart
        name="Head"
        position={[0, 4.5, 0]}
        size={[1.2, 1.2, 1.2]}
        radius={0.22}
        selected={selected}
        onSelect={setSelected}
      >
        <mesh position={[0, 0, 0.606]}>
          <planeGeometry args={[0.95, 0.58]} />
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

  const lookStart = useRef({ x: 0, y: 0 });
  const previousLook = useRef({ x: 0, y: 0 });
  const isDraggingCamera = useRef(false);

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
    e.stopPropagation();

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

  // Camera only starts when the event reaches the empty viewport.
  // BodyPart stops propagation, so touching a character part
  // will select it without starting camera movement.

  const startLook = (e) => {
    if (e.pointerType === 'mouse') return;
    if (e.target.tagName !== 'CANVAS') return;

    lookPointer.current = e.pointerId;
    isDraggingCamera.current = false;

    lookStart.current = {
      x: e.clientX,
      y: e.clientY
    };

    previousLook.current = {
      x: e.clientX,
      y: e.clientY
    };

    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const moveLook = (e) => {
    if (lookPointer.current !== e.pointerId) return;

    const totalX = e.clientX - lookStart.current.x;
    const totalY = e.clientY - lookStart.current.y;

    // Ignore tiny movements so taps stay taps.
    if (!isDraggingCamera.current) {
      if (Math.hypot(totalX, totalY) < 8) return;

      isDraggingCamera.current = true;

      previousLook.current = {
        x: e.clientX,
        y: e.clientY
      };

      return;
    }

    look.current.x += e.clientX - previousLook.current.x;
    look.current.y += e.clientY - previousLook.current.y;

    previousLook.current = {
      x: e.clientX,
      y: e.clientY
    };
  };

  const stopLook = (e) => {
    if (lookPointer.current !== e.pointerId) return;

    lookPointer.current = null;
    isDraggingCamera.current = false;
  };

  return (
    <div
      className="world"
      onPointerDown={startLook}
      onPointerMove={moveLook}
      onPointerUp={stopLook}
      onPointerCancel={stopLook}
    >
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

      <div
        className="joystick-zone"
        ref={stickRef}
        onPointerDown={startJoystick}
        onPointerMove={moveJoystick}
        onPointerUp={stopJoystick}
        onPointerCancel={stopJoystick}
      >
        <div className="joystick-base">
          <div className="joystick-stick" />
        </div>
      </div>
    </div>
  );
}
