import React, { useRef, useEffect, useMemo, useState } from 'react';
import { Canvas, useThree, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

// ======================================
// CAMERA CONTROLLER
// ======================================

function CameraController({ joystick, locked }) {
  const { camera, gl, scene } = useThree();

  const keys = useRef({});
  const yaw = useRef(0);
  const pitch = useRef(0.5);
  const rightMouse = useRef(false);
  const touchLook = useRef(null);
  const raycaster = useMemo(() => new THREE.Raycaster(), []);

  useEffect(() => {
    const down = (e) => {
      keys.current[e.code] = true;
      if (e.button === 2) rightMouse.current = true;
    };

    const up = (e) => {
      keys.current[e.code] = false;
      if (e.button === 2) rightMouse.current = false;
    };

    const context = (e) => e.preventDefault();

    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('mousedown', down);
    window.addEventListener('mouseup', up);
    window.addEventListener('contextmenu', context);

    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('mousedown', down);
      window.removeEventListener('mouseup', up);
      window.removeEventListener('contextmenu', context);
    };
  }, []);

  useEffect(() => {
    const canvas = gl.domElement;
    canvas.style.touchAction = 'none';

    const isInteractiveObject = (object) => {
      let current = object;

      while (current) {
        if (
          current.userData?.interactionType === 'body' ||
          current.userData?.interactionType === 'gizmo'
        ) {
          return true;
        }

        current = current.parent;
      }

      return false;
    };

    const pointerDown = (e) => {
      if (e.pointerType === 'mouse') return;
      if (locked.current) return;

      const rect = canvas.getBoundingClientRect();

      const pointer = new THREE.Vector2(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );

      raycaster.setFromCamera(pointer, camera);

      const hits = raycaster.intersectObjects(scene.children, true);

      if (hits.length && isInteractiveObject(hits[0].object)) {
        touchLook.current = null;
        return;
      }

      touchLook.current = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY
      };

      canvas.setPointerCapture(e.pointerId);
    };

    const pointerMove = (e) => {
      if (!touchLook.current) return;
      if (touchLook.current.id !== e.pointerId) return;
      if (locked.current) return;

      yaw.current -= (e.clientX - touchLook.current.x) * 0.005;
      pitch.current -= (e.clientY - touchLook.current.y) * 0.005;

      touchLook.current.x = e.clientX;
      touchLook.current.y = e.clientY;
    };

    const pointerUp = (e) => {
      if (touchLook.current?.id === e.pointerId) {
        touchLook.current = null;
      }
    };

    const mouseMove = (e) => {
      if (!rightMouse.current || locked.current) return;

      yaw.current -= e.movementX * 0.003;
      pitch.current -= e.movementY * 0.003;
    };

    canvas.addEventListener('pointerdown', pointerDown);
    canvas.addEventListener('pointermove', pointerMove);
    canvas.addEventListener('pointerup', pointerUp);
    canvas.addEventListener('pointercancel', pointerUp);
    canvas.addEventListener('mousemove', mouseMove);

    return () => {
      canvas.removeEventListener('pointerdown', pointerDown);
      canvas.removeEventListener('pointermove', pointerMove);
      canvas.removeEventListener('pointerup', pointerUp);
      canvas.removeEventListener('pointercancel', pointerUp);
      canvas.removeEventListener('mousemove', mouseMove);
    };
  }, [camera, gl, scene, raycaster, locked]);

  useFrame((_, delta) => {
    if (locked.current) return;

    const speed = 12 * Math.min(delta, 0.05);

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

    movement.add(
      forward.clone().multiplyScalar(-joystick.current.y)
    );

    movement.add(
      right.clone().multiplyScalar(joystick.current.x)
    );

    if (movement.length() > 1) movement.normalize();

    camera.position.addScaledVector(movement, speed);
  });

  return null;
}

// ======================================
// FLOOR
// ======================================

function Platform({ onEmptyClick }) {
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
        onClick={(e) => {
          e.stopPropagation();
          onEmptyClick();
        }}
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
      raycast={() => null}
    >
      <cylinderGeometry args={[0.65, 0.65, 0.006, 20]} />
      <meshStandardMaterial color="#e8e8e8" roughness={1} />
    </instancedMesh>
  );
}

// ======================================
// FACE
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

function HeadFace() {
  const texture = useSmileTexture();

  return (
    <mesh
      position={[0, 0, 0.606]}
      raycast={() => null}
    >
      <planeGeometry args={[0.95, 0.58]} />
      <meshBasicMaterial
        map={texture}
        transparent
        depthWrite={false}
        side={THREE.DoubleSide}
      />
    </mesh>
  );
}

// ======================================
// BODY PART DATA
// ======================================

const initialParts = {
  'Left Leg': {
    position: [-0.5, 0.9, 0],
    size: [1, 2, 1],
    radius: 0.07
  },
  'Right Leg': {
    position: [0.5, 0.9, 0],
    size: [1, 2, 1],
    radius: 0.07
  },
  'Torso': {
    position: [0, 2.9, 0],
    size: [2, 2, 1],
    radius: 0.09
  },
  'Left Arm': {
    position: [-1.5, 2.9, 0],
    size: [1, 2, 1],
    radius: 0.07
  },
  'Right Arm': {
    position: [1.5, 2.9, 0],
    size: [1, 2, 1],
    radius: 0.07
  },
  'Head': {
    position: [0, 4.5, 0],
    size: [1.2, 1.2, 1.2],
    radius: 0.22
  }
};

// ======================================
// BODY PART
// ======================================

function BodyPart({ name, data, selected, locked, onSelect }) {
  const geometry = useMemo(
    () => new RoundedBoxGeometry(
      data.size[0],
      data.size[1],
      data.size[2],
      4,
      data.radius
    ),
    [data.size, data.radius]
  );

  const outlineGeometry = useMemo(
    () => new THREE.EdgesGeometry(geometry),
    [geometry]
  );

  const isSelected = selected === name;
  const bodyRaycast = useMemo(() => {
  return function (raycaster, intersects) {
    if (selected === name) return;

    THREE.Mesh.prototype.raycast.call(
      this,
      raycaster,
      intersects
    );
  };
}, [selected, name]);

  return (
    <mesh
      position={data.position}
      rotation={data.rotation}
      scale={data.scale}
      geometry={geometry}
      castShadow
      receiveShadow
      userData={{ interactionType: 'body' }}
      raycast={bodyRaycast}
      onClick={(e) => {
        e.stopPropagation();

        if (!locked.current) {
          onSelect(name);
        }
      }}
    >
      <meshStandardMaterial color="#999999" roughness={0.85} />

      {isSelected && (
        <lineSegments
          geometry={outlineGeometry}
          scale={[1.015, 1.015, 1.015]}
          renderOrder={10}
          raycast={() => null}
        >
          <lineBasicMaterial
            color="#55ccff"
            depthTest={false}
          />
        </lineSegments>
      )}

      {name === 'Head' && <HeadFace />}
    </mesh>
  );
}

// ======================================
// TRANSFORM GIZMO
// ======================================

function TransformGizmo({
  mode,
  selected,
  parts,
  updatePart,
  locked
}) {
  const drag = useRef(null);

  const colors = {
    X: '#ff4545',
    Y: '#42e66b',
    Z: '#459bff'
  };

  const data = selected ? parts[selected] : null;

  if (!data) return null;

  const size = data.size;

  const offsets = {
    X: size[0] / 2 + 0.55,
    Y: size[1] / 2 + 0.55,
    Z: size[2] / 2 + 0.55
  };

  const axes = [
    {
      name: 'X',
      position: [offsets.X, 0, 0],
      rotation: [0, 0, -Math.PI / 2]
    },
    {
      name: 'Y',
      position: [0, offsets.Y, 0],
      rotation: [0, 0, 0]
    },
    {
      name: 'Z',
      position: [0, 0, offsets.Z],
      rotation: [Math.PI / 2, 0, 0]
    }
  ];

  const startDrag = (e, axis) => {
    e.stopPropagation();

    if (e.nativeEvent?.cancelable) {
      e.nativeEvent.preventDefault();
    }

    if (!selected || locked.current || drag.current) return;

    locked.current = true;

    const pointerId = e.pointerId;

    const initial = parts[selected];

    drag.current = {
      pointerId,
      axis,
      startX: e.clientX,
      startY: e.clientY,
      position: [...initial.position],
      rotation: [...initial.rotation],
      scale: [...initial.scale]
    };

    const move = (event) => {
      if (!drag.current || event.pointerId !== pointerId) return;

      event.preventDefault();

      const current = drag.current;

      const dx = event.clientX - current.startX;
      const dy = event.clientY - current.startY;

      const index = axis === 'X' ? 0 : axis === 'Y' ? 1 : 2;

      if (mode === 'move') {
        const next = [...current.position];

        const amount = axis === 'Y'
          ? -dy * 0.015
          : dx * 0.015;

        next[index] += amount;

        updatePart(selected, { position: next });
      }

      if (mode === 'rotate') {
        const next = [...current.rotation];

        next[index] += (dx - dy) * 0.01;

        updatePart(selected, { rotation: next });
      }

      if (mode === 'scale') {
        const next = [...current.scale];

        const amount = 1 + (dx - dy) * 0.005;

        next[index] = Math.max(
          0.1,
          current.scale[index] * amount
        );

        updatePart(selected, { scale: next });
      }
    };

    const release = (event) => {
      if (event.pointerId !== pointerId) return;

      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', release);
      window.removeEventListener('pointercancel', release);

      drag.current = null;
      locked.current = false;
    };

    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
  };

  const handleProps = (axis) => ({
    userData: { interactionType: 'gizmo' },
    onPointerDown: (e) => startDrag(e, axis.name)
  });

  return (
    <group position={data.position}>

      {mode === 'move' && axes.map((axis) => (
        <group key={axis.name}>

          <mesh
            position={[
              axis.position[0] / 2,
              axis.position[1] / 2,
              axis.position[2] / 2
            ]}
            rotation={axis.rotation}
            {...handleProps(axis)}
          >
            <cylinderGeometry args={[0.075, 0.075, offsets[axis.name], 12]} />
            <meshBasicMaterial
              color={colors[axis.name]}
              depthTest={false}
            />
          </mesh>

          <mesh
            position={[
              axis.position[0] * 1.3,
              axis.position[1] * 1.3,
              axis.position[2] * 1.3
            ]}
            rotation={axis.rotation}
            {...handleProps(axis)}
          >
            <coneGeometry args={[0.19, 0.36, 12]} />
            <meshBasicMaterial
              color={colors[axis.name]}
              depthTest={false}
            />
          </mesh>

        </group>
      ))}

      {mode === 'rotate' && axes.map((axis) => (
        <mesh
          key={axis.name}
          rotation={
            axis.name === 'X'
              ? [0, Math.PI / 2, 0]
              : axis.name === 'Y'
                ? [Math.PI / 2, 0, 0]
                : [0, 0, 0]
          }
          {...handleProps(axis)}
        >
          <torusGeometry
            args={[
              Math.max(size[0], size[1], size[2]) / 2 + 0.55,
              0.075,
              12,
              64
            ]}
          />
          <meshBasicMaterial
            color={colors[axis.name]}
            depthTest={false}
          />
        </mesh>
      ))}

      {mode === 'scale' && axes.map((axis) => (
        <mesh
          key={axis.name}
          position={[
            axis.position[0] * 1.35,
            axis.position[1] * 1.35,
            axis.position[2] * 1.35
          ]}
          {...handleProps(axis)}
        >
          <sphereGeometry args={[0.22, 16, 16]} />
          <meshBasicMaterial
            color={colors[axis.name]}
            depthTest={false}
          />
        </mesh>
      ))}

    </group>
  );
}

// ======================================
// TOOLBAR
// ======================================

function TransformToolbar({ selected, mode, setMode }) {
  if (!selected) return null;

  const buttonStyle = (active) => ({
    padding: '10px 15px',
    borderRadius: '10px',
    border: active ? '1px solid #b9dcff' : '1px solid #777',
    background: active ? '#dceeff' : '#555',
    color: active ? '#273b50' : '#eee',
    fontWeight: 700,
    fontSize: '13px',
    cursor: 'pointer',
    touchAction: 'manipulation'
  });

  return (
    <div style={{
      position: 'absolute',
      top: 18,
      left: '50%',
      transform: 'translateX(-50%)',
      zIndex: 20,
      display: 'flex',
      alignItems: 'center',
      gap: 7,
      padding: 9,
      background: 'rgba(65,65,65,0.96)',
      border: '1px solid #aaa',
      borderRadius: 15,
      boxShadow: '0 8px 25px #0005',
      backdropFilter: 'blur(12px)'
    }}>
      {['move', 'rotate', 'scale'].map((item) => (
        <button
          key={item}
          style={buttonStyle(mode === item)}
          onClick={() => setMode(item)}
        >
          {item === 'move' ? '↔ Move' :
            item === 'rotate' ? '⟳ Rotate' : '⤢ Scale'}
        </button>
      ))}
    </div>
  );
}

// ======================================
// CHARACTER
// ======================================

function R6Character({
  selected,
  setSelected,
  parts,
  setParts,
  mode,
  locked
}) {
  const updatePart = (name, changes) => {
    setParts((previous) => ({
      ...previous,
      [name]: {
        ...previous[name],
        ...changes
      }
    }));
  };

  return (
    <>
      {Object.entries(parts).map(([name, data]) => (
        <BodyPart
          key={name}
          name={name}
          data={data}
          selected={selected}
          locked={locked}
          onSelect={setSelected}
        />
      ))}

      <TransformGizmo
        mode={mode}
        selected={selected}
        parts={parts}
        updatePart={updatePart}
        locked={locked}
      />
    </>
  );
}

// ======================================
// MAIN WORLD
// ======================================

export default function World() {
  const joystick = useRef({ x: 0, y: 0 });
  const locked = useRef(false);

  const [selected, setSelected] = useState(null);
  const [mode, setMode] = useState('move');

  const [parts, setParts] = useState(() =>
    Object.fromEntries(
      Object.entries(initialParts).map(([name, data]) => [
        name,
        {
          ...data,
          position: [...data.position],
          rotation: [0, 0, 0],
          scale: [1, 1, 1]
        }
      ])
    )
  );

  const stickRef = useRef(null);
  const joystickPointer = useRef(null);

  const updateJoystick = (e) => {
    if (!stickRef.current || locked.current) return;

    const rect = stickRef.current.getBoundingClientRect();

    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);

    const max = rect.width * 0.32;
    const distance = Math.hypot(dx, dy);
    const factor = distance > max ? max / distance : 1;

    const x = dx * factor;
    const y = dy * factor;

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
    if (locked.current) return;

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

  return (
    <div
      className="world"
      style={{
        position: 'relative',
        touchAction: 'none',
        overflow: 'hidden'
      }}
    >
      <TransformToolbar
        selected={selected}
        mode={mode}
        setMode={setMode}
      />

      <Canvas
        onPointerMissed={() => {
          if (!locked.current) setSelected(null);
        }}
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

        <Platform onEmptyClick={() => setSelected(null)} />

        <R6Character
          selected={selected}
          setSelected={setSelected}
          parts={parts}
          setParts={setParts}
          mode={mode}
          locked={locked}
        />

        <CameraController
          joystick={joystick}
          locked={locked}
        />
      </Canvas>

      <div
        className="joystick-zone"
        ref={stickRef}
        style={{ touchAction: 'none' }}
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
