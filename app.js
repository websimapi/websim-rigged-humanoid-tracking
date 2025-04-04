import * as THREE from 'three';
import { config } from './config.js';
import { createSimpleRiggedModel, updateSimpleRiggedModel } from './riggingUtils.js'; 

const Holistic = window.Holistic;
const drawConnectors = window.drawConnectors;
const drawLandmarks = window.drawLandmarks;
const Camera = window.Camera;

const POSE_CONNECTIONS = [
    [11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24],
    [23, 25], [24, 26], [25, 27], [26, 28], [27, 29], [28, 30], [29, 31], [30, 32], [27, 31], [28, 32]
];
const HAND_CONNECTIONS = [
    [0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [0, 9], [9, 10],
    [10, 11], [11, 12], [0, 13], [13, 14], [14, 15], [15, 16], [0, 17], [17, 18],
    [18, 19], [19, 20], [5, 9], [9, 13], [13, 17] // Simplified palm
];

const video = document.getElementById('webcam');
const canvas = document.getElementById('output-canvas');
const ctx = canvas.getContext('2d');
const statusElement = document.getElementById('status');
const sceneContainer = document.getElementById('scene-container');

let holistic;
let camera;

let scene, renderer, camera3D;
let riggedModel = null; 
let modelParts = {};   

async function init() {
    try {
        statusElement.textContent = "Initializing holistic model...";
        
        holistic = new Holistic({
            locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/holistic@0.5.1635989137/${file}`
        });
        
        holistic.setOptions(config.modelSettings);
        holistic.onResults(onResults);
        
        camera = new Camera(video, {
            onFrame: async () => {
                if (!video.paused && video.readyState >= 3) { 
                   await holistic.send({ image: video });
                }
            },
            width: config.camera.width,
            height: config.camera.height,
        });
        
        initThreeJS();
        
        await camera.start();
        
        resizeCanvasToDisplaySize();
        window.addEventListener('resize', resizeCanvasToDisplaySize);

        statusElement.textContent = "Tracking active";
    } catch (error) {
        console.error("Error initializing:", error);
        statusElement.textContent = "Initialization Error: " + error.message;
    }
}

function initThreeJS() {
    scene = new THREE.Scene();
    scene.background = new THREE.Color(config.threeJS.background);

    camera3D = new THREE.PerspectiveCamera(75, sceneContainer.clientWidth / sceneContainer.clientHeight, 0.1, 100); 
    camera3D.position.set(0, 0.5, 4); 
    camera3D.lookAt(0, 0, 0); 

    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(sceneContainer.clientWidth, sceneContainer.clientHeight);
    renderer.shadowMap.enabled = true; 
    sceneContainer.appendChild(renderer.domElement);

    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(5, 10, 7.5);
    directionalLight.castShadow = true; 
    scene.add(directionalLight);
    
    const planeGeometry = new THREE.PlaneGeometry( 10, 10 );
    const planeMaterial = new THREE.MeshStandardMaterial( { color: 0x444444, side: THREE.DoubleSide } );
    const plane = new THREE.Mesh( planeGeometry, planeMaterial );
    plane.rotation.x = -Math.PI / 2; 
    plane.position.y = config.riggedModel.positionOffset.y - config.riggedModel.scale * 0.5; 
    plane.receiveShadow = true; 
    scene.add( plane );


    const { model, parts } = createSimpleRiggedModel(scene);
    riggedModel = model;
    modelParts = parts;

    window.addEventListener('resize', () => {
        camera3D.aspect = sceneContainer.clientWidth / sceneContainer.clientHeight;
        camera3D.updateProjectionMatrix();
        renderer.setSize(sceneContainer.clientWidth, sceneContainer.clientHeight);
    });

    animate();
}

function animate() {
    requestAnimationFrame(animate);
    renderer.render(scene, camera3D);
}

function resizeCanvasToDisplaySize() {
    if (video.videoWidth > 0 && video.videoHeight > 0) {
        const displayWidth = video.clientWidth;
        const displayHeight = video.clientHeight;

        if (canvas.width !== displayWidth || canvas.height !== displayHeight) {
            canvas.width = displayWidth;
            canvas.height = displayHeight;
        }
         ctx.setTransform(
            displayWidth / video.videoWidth, 0, 
            0, displayHeight / video.videoHeight, 
            0, 0); 
    }
}

function onResults(results) {
    if (riggedModel && modelParts && results.poseWorldLandmarks) { 
        updateSimpleRiggedModel(results.poseLandmarks, modelParts);
    } else if (riggedModel && modelParts && results.poseLandmarks) {
         updateSimpleRiggedModel(results.poseLandmarks, modelParts);
    }

    if (config.riggedModel.draw2DOverlay) {
        resizeCanvasToDisplaySize(); 
        
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0); 
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.restore(); 

        if (results.poseLandmarks) {
            drawConnectors(ctx, results.poseLandmarks, POSE_CONNECTIONS, { color: config.colors.body.connectors, lineWidth: 2 });
            const bodyLandmarksToDraw = results.poseLandmarks.filter((_, i) => i >= 11);
            drawLandmarks(ctx, bodyLandmarksToDraw, { color: config.colors.body.landmarks, radius: config.pointSizes.body });

            if (results.leftHandLandmarks) {
                drawConnectors(ctx, results.leftHandLandmarks, HAND_CONNECTIONS, { color: config.colors.leftHand.connectors });
                drawLandmarks(ctx, results.leftHandLandmarks, { color: config.colors.leftHand.landmarks, radius: config.pointSizes.hand });
            }
            if (results.rightHandLandmarks) {
                drawConnectors(ctx, results.rightHandLandmarks, HAND_CONNECTIONS, { color: config.colors.rightHand.connectors });
                drawLandmarks(ctx, results.rightHandLandmarks, { color: config.colors.rightHand.landmarks, radius: config.pointSizes.hand });
            }
        }
    } else {
        ctx.save();
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.restore();
    }
}

window.addEventListener('DOMContentLoaded', init);