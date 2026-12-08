import React, { useRef, useEffect } from 'react';
import { Canvas, useThree, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

// CAMERA AND MOVEMENT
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

    return () => {
      canvas.removeEventListener('mousemove', mouseMove);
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

    const w = keys.current['KeyW'] && rightMouse.current;
    const s = keys.current['KeyS'] && rightMouse.current;
    const a = keys.current['KeyA'] && rightMouse.current;
    const d = keys.current['KeyD'] && rightMouse.current;

    if (w) movement.add(forward);
    if (s) movement.sub(forward);
    if (a) movement.sub(right);
    if (d) movement.add(right);

    if (joystick.current.y < -0.1) {
      movement.add(
        forward.clone().multiplyScalar(-joystick.current.y)
      );
    }

    if (joystick.current.y > 0.1) {
      movement.sub(
        forward.clone().multiplyScalar(joystick.current.y)
      );
    }

    movement.add(right.clone().multiplyScalar(joystick.current.x));

    if (movement.length() > 1) movement.normalize();

    camera.position.addScaledVector(movement, speed);
  });

  return null;
}

// ROBLOX-STYLE STUDDED FLOOR
function Platform() {
  const studs = [];
  const spacing = 4;
  const count = 37;

  for (let x = -count; x <= count; x++) {
    for (let z = -count; z <= count; z++) {
      studs.push([x * spacing, 0.025, z * spacing]);
    }
  }

  return (
    <group>
      {/* White base platform */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.1, 0]}
        receiveShadow
      >
        <planeGeometry args={[300, 300]} />
        <meshStandardMaterial
          color="#ffffff"
          roughness={0.9}
        />
      </mesh>

      {/* Raised studs */}
      <StudInstances positions={studs} />
    </group>
  );
}

// INSTANCED STUDS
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
      castShadow
      receiveShadow
    >
      <cylinderGeometry args={[0.65, 0.65, 0.25, 16]} />
      <meshStandardMaterial
        color="#e5e5e5"
        roughness={0.8}
      />
    </instancedMesh>
  );
}

// MAIN WORLD
export default function World() {
  const joystick = useRef({ x: 0, y: 0 });
  const look = useRef({ x: 0, y: 0 });

  const stickRef = useRef(null);
  const joystickPointer = useRef(null);
  const lookPointer = useRef(null);
  const previousLook = useRef({ x: 0, y: 0 });

  // JOYSTICK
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

  // MOBILE CAMERA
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

        <ambientLight intensity={1.2} />

        <directionalLight
          position={[30, 50, 20]}
          intensity={1.5}
          castShadow
        />

        <Platform />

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

      {/* MOBILE CAMERA CONTROL */}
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
