import React, { useRef, useEffect } from 'react';
import { Canvas, useThree, useFrame } from '@react-three/fiber';
import * as THREE from 'three';

function CameraController({ joystick, look }) {
  const { camera, gl } = useThree();

  const keys = useRef({});
  const yaw = useRef(0);
  const pitch = useRef(-0.35);
  const rightMouse = useRef(false);

  useEffect(() => {
    const down = (e) => {
      keys.current[e.code] = true;
    };

    const up
