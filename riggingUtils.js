import * as THREE from 'three';
import { config } from './config.js';

// --- Constants ---
const { riggedModel: modelConfig } = config;
const PI = Math.PI;
const RIGHT_HAND_OFFSET = new THREE.Euler(0, PI / 2, 0);
const LEFT_HAND_OFFSET = new THREE.Euler(0, -PI / 2, 0);

// --- Bone Name Mapping (Example for a simple T-pose model) ---
// These would need to be adjusted based on the actual bone names of a loaded GLTF model
// For our procedural model, we use direct object references.
const BONE_MAPPING = {
    // Spine/Hips
    Hips: 'hips', // Or Pelvis
    Spine: 'spine', // Lower spine
    Spine1: 'spine1', // Mid spine
    Spine2: 'spine2', // Upper spine (chest)

    // Neck/Head
    Neck: 'neck',
    Head: 'head',

    // Left Arm
    LeftShoulder: 'leftShoulder',
    LeftArm: 'leftUpperArm', // Upper Arm
    LeftForeArm: 'leftLowerArm', // Lower Arm
    LeftHand: 'leftHand',

    // Right Arm
    RightShoulder: 'rightShoulder',
    RightArm: 'rightUpperArm',
    RightForeArm: 'rightLowerArm',
    RightHand: 'rightHand',

    // Left Leg
    LeftUpLeg: 'leftUpperLeg',
    LeftLeg: 'leftLowerLeg', // Shin
    LeftFoot: 'leftFoot',
    LeftToeBase: 'leftToe', // Or Toes

    // Right Leg
    RightUpLeg: 'rightUpperLeg',
    RightLeg: 'rightLowerLeg',
    RightFoot: 'rightFoot',
    RightToeBase: 'rightToe',
};

// --- MediaPipe Landmark Indices ---
// (Based on https://google.github.io/mediapipe/solutions/pose.html#pose-landmark-model-details)
const LM_INDICES = {
    NOSE: 0,
    LEFT_EYE_INNER: 1, LEFT_EYE: 2, LEFT_EYE_OUTER: 3,
    RIGHT_EYE_INNER: 4, RIGHT_EYE: 5, RIGHT_EYE_OUTER: 6,
    LEFT_EAR: 7, RIGHT_EAR: 8,
    MOUTH_LEFT: 9, MOUTH_RIGHT: 10,
    LEFT_SHOULDER: 11, RIGHT_SHOULDER: 12,
    LEFT_ELBOW: 13, RIGHT_ELBOW: 14,
    LEFT_WRIST: 15, RIGHT_WRIST: 16,
    LEFT_PINKY: 17, RIGHT_PINKY: 18,
    LEFT_INDEX: 19, RIGHT_INDEX: 20,
    LEFT_THUMB: 21, RIGHT_THUMB: 22,
    LEFT_HIP: 23, RIGHT_HIP: 24,
    LEFT_KNEE: 25, RIGHT_KNEE: 26,
    LEFT_ANKLE: 27, RIGHT_ANKLE: 28,
    LEFT_HEEL: 29, RIGHT_HEEL: 30,
    LEFT_FOOT_INDEX: 31, RIGHT_FOOT_INDEX: 32,
};

// --- Helper Functions ---

// Get 3D world position from normalized landmark data
const landmarkToVector3 = (lm, scaleFactor = 2.5, offset = { x: 0.5, y: 0.5 }) => {
    // The Z coordinate from MediaPipe might need scaling/adjustment depending on the desired depth perception.
    // It's often less reliable than X/Y.
    // Flip X and Y based on common 3D conventions vs screen coordinates.
    return new THREE.Vector3(
        -(lm.x - offset.x) * scaleFactor,
        -(lm.y - offset.y) * scaleFactor,
         (lm.z || 0) * scaleFactor * 1.5 // Slightly amplify Z, might need tuning
    );
};

// Calculate rotation (Quaternion) to align an object from 'start' to 'end' points
const calculateBoneRotation = (startVec, endVec, up = new THREE.Vector3(0, 1, 0)) => {
    const direction = new THREE.Vector3().subVectors(endVec, startVec).normalize();
    const quaternion = new THREE.Quaternion();
    // Use lookAt matrix to derive quaternion
    const matrix = new THREE.Matrix4();
    matrix.lookAt(startVec, endVec, up); // Eye at start, looking at end
    quaternion.setFromRotationMatrix(matrix);
    return quaternion;
};

// More robust lookAt quaternion calculation
function lookAtQuaternion(eye, target, up) {
    const matrix = new THREE.Matrix4();
    matrix.lookAt(eye, target, up);
    return new THREE.Quaternion().setFromRotationMatrix(matrix);
}


// --- Procedural Rigged Model Creation ---

export function createSimpleRiggedModel(scene) {
    const model = new THREE.Group();
    model.scale.setScalar(modelConfig.scale);
    model.position.set(modelConfig.positionOffset.x, modelConfig.positionOffset.y, modelConfig.positionOffset.z);
    scene.add(model);

    const parts = {}; // To store references to movable parts

    // Basic material
    const defaultMaterial = new THREE.MeshStandardMaterial({ color: 0xcccccc, roughness: 0.6, metalness: 0.2 });
    const createLimbMaterial = (color) => color ? new THREE.MeshStandardMaterial({ color: color, roughness: 0.7, metalness: 0.1 }) : defaultMaterial;

    // --- Create Body Parts --- (Simplified Boxy Look)
    const torsoHeight = 0.8, torsoWidth = 0.4, torsoDepth = 0.2;
    const headSize = 0.3;
    const limbWidth = 0.12;
    const armLength = 0.5, forearmLength = 0.45;
    const legLength = 0.6, lowerLegLength = 0.55;
    const handSize = 0.15, footSize = 0.2;

    // Hips (Root)
    const hips = new THREE.Group();
    model.add(hips);
    parts.hips = hips; // Often the root bone

    // Torso (Spine segments)
    const torsoMaterial = createLimbMaterial(modelConfig.colors.torso);
    const spine = new THREE.Mesh(new THREE.BoxGeometry(torsoWidth * 0.8, torsoHeight * 0.4, torsoDepth * 0.8), torsoMaterial);
    spine.position.y = torsoHeight * 0.2; // Bottom part
    hips.add(spine);
    parts.spine = spine; // Use spine as the lower torso rotation point

    const chest = new THREE.Mesh(new THREE.BoxGeometry(torsoWidth, torsoHeight * 0.6, torsoDepth), torsoMaterial);
    chest.position.y = torsoHeight * 0.6; // Upper part, relative to spine base
    spine.add(chest); // Attach chest to spine
    parts.chest = chest; // Use chest as the upper torso rotation point

    // Neck and Head
    const headMaterial = createLimbMaterial(modelConfig.colors.head);
    const neck = new THREE.Group(); // Use a group for easier rotation pivot
    neck.position.y = torsoHeight * 0.6 + headSize * 0.1; // Top of chest
    chest.add(neck);
    parts.neck = neck;

    const head = new THREE.Mesh(new THREE.SphereGeometry(headSize / 2, 16, 12), headMaterial);
    head.position.y = headSize * 0.4; // Position head above neck pivot
    neck.add(head);
    parts.head = head; // Can rotate the 'neck' group

    // Arms Material
    const armMaterial = createLimbMaterial(modelConfig.colors.arms);
    const handMaterial = createLimbMaterial(modelConfig.colors.hands);

    // Left Arm
    const leftShoulder = new THREE.Group(); // Shoulder joint
    leftShoulder.position.set(torsoWidth / 2 + limbWidth / 2, torsoHeight * 0.5, 0); // Side of chest
    chest.add(leftShoulder);
    parts.leftShoulder = leftShoulder;

    const leftUpperArm = new THREE.Mesh(new THREE.BoxGeometry(limbWidth, armLength, limbWidth), armMaterial);
    leftUpperArm.position.y = -armLength / 2; // Pivot at top
    leftShoulder.add(leftUpperArm);
    parts.leftUpperArm = leftUpperArm; // The mesh itself can hold further joints

    const leftLowerArm = new THREE.Mesh(new THREE.BoxGeometry(limbWidth * 0.9, forearmLength, limbWidth * 0.9), armMaterial);
    leftLowerArm.position.y = -forearmLength / 2; // Pivot at top
    leftUpperArm.add(leftLowerArm); // Attach to bottom of upper arm (adjust position within)
    leftLowerArm.position.y = -armLength / 2 - forearmLength/2 + limbWidth/2; // Relative position fix
    parts.leftLowerArm = leftLowerArm;

    const leftHand = new THREE.Mesh(new THREE.BoxGeometry(handSize, handSize * 0.8, handSize * 0.5), handMaterial);
    leftHand.position.y = -forearmLength / 2 - handSize * 0.4 + limbWidth/2; // Attach to bottom of lower arm
    leftLowerArm.add(leftHand);
    parts.leftHand = leftHand;


    // Right Arm (Mirror Left)
    const rightShoulder = new THREE.Group();
    rightShoulder.position.set(-(torsoWidth / 2 + limbWidth / 2), torsoHeight * 0.5, 0);
    chest.add(rightShoulder);
    parts.rightShoulder = rightShoulder;

    const rightUpperArm = new THREE.Mesh(new THREE.BoxGeometry(limbWidth, armLength, limbWidth), armMaterial);
    rightUpperArm.position.y = -armLength / 2;
    rightShoulder.add(rightUpperArm);
    parts.rightUpperArm = rightUpperArm;

    const rightLowerArm = new THREE.Mesh(new THREE.BoxGeometry(limbWidth * 0.9, forearmLength, limbWidth * 0.9), armMaterial);
    rightLowerArm.position.y = -forearmLength / 2;
    rightUpperArm.add(rightLowerArm);
     rightLowerArm.position.y = -armLength / 2 - forearmLength/2 + limbWidth/2; // Relative position fix
    parts.rightLowerArm = rightLowerArm;

    const rightHand = new THREE.Mesh(new THREE.BoxGeometry(handSize, handSize * 0.8, handSize * 0.5), handMaterial);
     rightHand.position.y = -forearmLength / 2 - handSize * 0.4 + limbWidth/2; // Attach to bottom of lower arm
    rightLowerArm.add(rightHand);
    parts.rightHand = rightHand;


    // Legs Material
    const legMaterial = createLimbMaterial(modelConfig.colors.legs);
    const footMaterial = createLimbMaterial(modelConfig.colors.feet);

     // Left Leg
    const leftUpperLeg = new THREE.Mesh(new THREE.BoxGeometry(limbWidth * 1.1, legLength, limbWidth * 1.1), legMaterial);
    leftUpperLeg.position.set(torsoWidth / 4, -legLength / 2, 0); // Below hips
    hips.add(leftUpperLeg);
    parts.leftUpperLeg = leftUpperLeg;

    const leftLowerLeg = new THREE.Mesh(new THREE.BoxGeometry(limbWidth, lowerLegLength, limbWidth), legMaterial);
    leftLowerLeg.position.y = -legLength / 2 - lowerLegLength/2 + limbWidth/2; // Below upper leg
    leftUpperLeg.add(leftLowerLeg);
    parts.leftLowerLeg = leftLowerLeg;

    const leftFoot = new THREE.Mesh(new THREE.BoxGeometry(footSize*0.8, footSize*0.6, footSize), footMaterial);
    leftFoot.position.y = -lowerLegLength/2 - footSize * 0.3 + limbWidth/2; // Below lower leg
    leftFoot.position.z = footSize * 0.2; // Foot forward slightly
    leftLowerLeg.add(leftFoot);
    parts.leftFoot = leftFoot;


    // Right Leg (Mirror Left)
    const rightUpperLeg = new THREE.Mesh(new THREE.BoxGeometry(limbWidth * 1.1, legLength, limbWidth * 1.1), legMaterial);
    rightUpperLeg.position.set(-torsoWidth / 4, -legLength / 2, 0);
    hips.add(rightUpperLeg);
    parts.rightUpperLeg = rightUpperLeg;

    const rightLowerLeg = new THREE.Mesh(new THREE.BoxGeometry(limbWidth, lowerLegLength, limbWidth), legMaterial);
    rightLowerLeg.position.y = -legLength / 2 - lowerLegLength/2 + limbWidth/2; // Below upper leg
    rightUpperLeg.add(rightLowerLeg);
    parts.rightLowerLeg = rightLowerLeg;

     const rightFoot = new THREE.Mesh(new THREE.BoxGeometry(footSize*0.8, footSize*0.6, footSize), footMaterial);
    rightFoot.position.y = -lowerLegLength/2 - footSize * 0.3 + limbWidth/2; // Below lower leg
    rightFoot.position.z = footSize * 0.2; // Foot forward slightly
    rightLowerLeg.add(rightFoot);
    parts.rightFoot = rightFoot;


    // --- Set Initial Rotations (T-Pose-like) ---
    // Example: Slightly rotate arms down
    // parts.leftShoulder.rotation.z = Math.PI * 0.1;
    // parts.rightShoulder.rotation.z = -Math.PI * 0.1;
    // Reset rotations before applying tracking data
    model.traverse(obj => {
        if (obj.isMesh || obj.isGroup) {
            obj.rotation.set(0,0,0);
        }
    });

     // Apply initial T-pose offsets for arms if needed (often models are not perfect T-pose)
    parts.leftUpperArm.rotation.z = PI / 2;
    parts.rightUpperArm.rotation.z = -PI / 2;


    return { model, parts }; // Return the main group and the dictionary of parts
}


// --- Update Rigged Model ---

const tempVec1 = new THREE.Vector3();
const tempVec2 = new THREE.Vector3();
const tempVec3 = new THREE.Vector3();
const tempQuat = new THREE.Quaternion();
const yAxis = new THREE.Vector3(0, 1, 0);
const zAxis = new THREE.Vector3(0, 0, 1);

// Function to apply rotation smoothly using slerp
function smoothRotate(object, targetQuaternion, factor) {
    if (factor >= 1) {
        object.quaternion.copy(targetQuaternion);
    } else if (factor > 0) {
        object.quaternion.slerp(targetQuaternion, factor);
    }
    // else factor is 0 or less, no rotation
}


export function updateSimpleRiggedModel(landmarks, modelParts) {
    if (!landmarks || !modelParts) return;

    const smoothingFactor = modelConfig.rotationSmoothingFactor;

    // --- Get World Positions ---
    // Convert normalized landmarks to 3D vectors in our scene space
    const wPos = {}; // World Positions
    for (const key in LM_INDICES) {
        const index = LM_INDICES[key];
        if (landmarks[index]) {
             // Apply scaling and offset consistent with stick figure
            wPos[key] = landmarkToVector3(landmarks[index], modelConfig.scale, {x: 0.5, y: 0.5});
        }
    }

     // Helper function to check if needed landmarks exist
    const checkLandmarks = (...lmKeys) => lmKeys.every(key => wPos[key]);

    // --- Calculate Rotations ---

    // TORSO / HIPS
    if (checkLandmarks('LEFT_SHOULDER', 'RIGHT_SHOULDER', 'LEFT_HIP', 'RIGHT_HIP')) {
        // Calculate hip center and shoulder center
        const hipCenter = tempVec1.lerpVectors(wPos.LEFT_HIP, wPos.RIGHT_HIP, 0.5);
        const shoulderCenter = tempVec2.lerpVectors(wPos.LEFT_SHOULDER, wPos.RIGHT_SHOULDER, 0.5);
        
        // Calculate torso direction (upwards)
        const torsoDir = tempVec3.subVectors(shoulderCenter, hipCenter).normalize();

        // Calculate rotation for the hips/spine based on torso direction
        // Use shoulders direction for side-to-side tilt reference
        const shoulderDir = tempVec1.subVectors(wPos.RIGHT_SHOULDER, wPos.LEFT_SHOULDER).normalize();
        const torsoUp = yAxis; // Assuming initial model 'up' is Y
        
        // Simple approach: Align spine roughly with the torso direction
        // More complex: Calculate twist, bend etc.
        
        // Calculate target quaternion for hips/spine
        tempQuat.setFromUnitVectors(torsoUp, torsoDir); 
        // Apply some rotation based on shoulder tilt (roll)
        const torsoRight = new THREE.Vector3().crossVectors(torsoDir, shoulderDir).normalize();
        const leanMatrix = new THREE.Matrix4().lookAt(hipCenter, shoulderCenter, torsoRight); // Use shoulder diff as 'up'
        tempQuat.setFromRotationMatrix(leanMatrix);


        // Apply to hips (root) or spine
        if(modelParts.hips) smoothRotate(modelParts.hips, tempQuat, smoothingFactor);
        // Optionally apply differential rotation to chest if landmarks allow
         // if(modelParts.chest) modelParts.chest.quaternion.slerp(tempQuat, smoothingFactor); // Maybe less rotation than hips
    }


    // HEAD / NECK
    if (checkLandmarks('NOSE', 'LEFT_EAR', 'RIGHT_EAR', 'LEFT_SHOULDER', 'RIGHT_SHOULDER')) {
         const neckBase = tempVec1.lerpVectors(wPos.LEFT_SHOULDER, wPos.RIGHT_SHOULDER, 0.5);
         const nosePos = wPos.NOSE;
         const earCenter = tempVec2.lerpVectors(wPos.LEFT_EAR, wPos.RIGHT_EAR, 0.5);

        // Direction from neck base towards nose/ear center avg
        const headDir = tempVec3.subVectors(nosePos, neckBase).normalize(); // Simple forward dir
        
         // Use ear difference for roll/tilt reference
        const earDir = tempVec1.subVectors(wPos.RIGHT_EAR, wPos.LEFT_EAR).normalize();
        const headUp = new THREE.Vector3().crossVectors(earDir, headDir).normalize(); // Calculate 'up' based on ear line

        const headMatrix = new THREE.Matrix4().lookAt(neckBase, nosePos, earDir); // look towards nose, use ear diff as up
         tempQuat.setFromRotationMatrix(headMatrix);

        if (modelParts.neck) smoothRotate(modelParts.neck, tempQuat, smoothingFactor);
    }


    // ARMS
    const rotateLimb = (upperPart, lowerPart, handPart, shoulderPos, elbowPos, wristPos, side) => {
        if (!upperPart || !lowerPart || !shoulderPos || !elbowPos || !wristPos) return;

        const upperArmDir = tempVec1.subVectors(elbowPos, shoulderPos);
        const lowerArmDir = tempVec2.subVectors(wristPos, elbowPos);
        
        // --- Upper Arm Rotation ---
        // Align upper arm bone direction with shoulder->elbow vector
        // Need initial bone direction (e.g., -Y for our procedural model)
        const initialUpperArmDir = new THREE.Vector3(0, -1, 0); // Adjust if model is different
        tempQuat.setFromUnitVectors(initialUpperArmDir, upperArmDir.normalize());
        // Apply rotation relative to parent (shoulder/chest)
         smoothRotate(upperPart, tempQuat, smoothingFactor);


        // --- Lower Arm Rotation (Relative to Upper Arm) ---
        // Calculate the rotation needed to align lower arm relative to the upper arm's new orientation
        const initialLowerArmDir = new THREE.Vector3(0, -1, 0); // Assumes lower arm initially points down from elbow
       
        // We need the world direction of the lower arm
        const lowerArmWorldDir = lowerArmDir.normalize();

        // Calculate target quaternion in world space
        const lowerArmWorldQuat = new THREE.Quaternion().setFromUnitVectors(initialLowerArmDir, lowerArmWorldDir);

        // Convert world quaternion to local quaternion (relative to upper arm)
        const parentWorldQuat = new THREE.Quaternion();
        upperPart.getWorldQuaternion(parentWorldQuat); // Get upper arm's world rotation
        const localQuat = lowerArmWorldQuat.multiply(parentWorldQuat.invert()); // q_local = q_world * q_parent_inverse

        smoothRotate(lowerPart, localQuat, smoothingFactor);


         // --- Hand Rotation (Optional - more complex) ---
        // Use wrist, pinky, index landmarks to estimate hand orientation
        if (handPart && checkLandmarks(`${side}_WRIST`, `${side}_PINKY`, `${side}_INDEX`)) {
            const pinkyPos = wPos[`${side}_PINKY`];
            const indexPos = wPos[`${side}_INDEX`];

            // Vector across the palm (index to pinky)
             const handAcross = tempVec1.subVectors(pinkyPos, indexPos).normalize();
             // Vector pointing forward from wrist (approximate)
             const handForward = tempVec2.subVectors(indexPos, wristPos).normalize(); // Or average index/pinky -> wrist
            
             // Calculate 'up' direction for the hand (orthogonal to forward and across)
            const handUp = tempVec3.crossVectors(handForward, handAcross).normalize();

            // Target rotation matrix for the hand in world space
            const handMatrix = new THREE.Matrix4().lookAt(wristPos, indexPos, handUp); // Look towards index finger
            const handWorldQuat = new THREE.Quaternion().setFromRotationMatrix(handMatrix);

            // Convert to local space (relative to lower arm)
            const lowerArmWorldQuat = new THREE.Quaternion();
            lowerPart.getWorldQuaternion(lowerArmWorldQuat);
            const handLocalQuat = handWorldQuat.multiply(lowerArmWorldQuat.invert());

            // Apply an offset if the hand mesh isn't oriented correctly initially
            const offset = (side === 'RIGHT') ? RIGHT_HAND_OFFSET : LEFT_HAND_OFFSET;
             handLocalQuat.multiply(new THREE.Quaternion().setFromEuler(offset));


            smoothRotate(handPart, handLocalQuat, smoothingFactor * 0.8); // Slightly less smoothing maybe
        }

    };

    if (checkLandmarks('LEFT_SHOULDER', 'LEFT_ELBOW', 'LEFT_WRIST')) {
        rotateLimb(modelParts.leftUpperArm, modelParts.leftLowerArm, modelParts.leftHand,
                   wPos.LEFT_SHOULDER, wPos.LEFT_ELBOW, wPos.LEFT_WRIST, 'LEFT');
    }
     if (checkLandmarks('RIGHT_SHOULDER', 'RIGHT_ELBOW', 'RIGHT_WRIST')) {
        rotateLimb(modelParts.rightUpperArm, modelParts.rightLowerArm, modelParts.rightHand,
                   wPos.RIGHT_SHOULDER, wPos.RIGHT_ELBOW, wPos.RIGHT_WRIST, 'RIGHT');
    }

     // LEGS (Similar logic to arms)
    const rotateLeg = (upperPart, lowerPart, footPart, hipPos, kneePos, anklePos, footIndexPos) => {
        if (!upperPart || !lowerPart || !hipPos || !kneePos || !anklePos) return;

        const upperLegDir = tempVec1.subVectors(kneePos, hipPos);
        const lowerLegDir = tempVec2.subVectors(anklePos, kneePos);

        // Upper Leg
        const initialUpperLegDir = new THREE.Vector3(0, -1, 0); // Assumes model leg points down
        tempQuat.setFromUnitVectors(initialUpperLegDir, upperLegDir.normalize());
        smoothRotate(upperPart, tempQuat, smoothingFactor);

        // Lower Leg (Relative to Upper Leg)
        const initialLowerLegDir = new THREE.Vector3(0, -1, 0);
        const lowerLegWorldDir = lowerLegDir.normalize();
        const lowerLegWorldQuat = new THREE.Quaternion().setFromUnitVectors(initialLowerLegDir, lowerLegWorldDir);
        const parentWorldQuat = new THREE.Quaternion();
        upperPart.getWorldQuaternion(parentWorldQuat);
        const localQuat = lowerLegWorldQuat.multiply(parentWorldQuat.invert());
        smoothRotate(lowerPart, localQuat, smoothingFactor);

         // Foot (Optional - Basic ankle alignment)
        if(footPart && footIndexPos){
            const initialFootDir = new THREE.Vector3(0, 0, 1); // Assume foot mesh points forward (Z)
             const footDir = tempVec3.subVectors(footIndexPos, anklePos).normalize();

            const footWorldQuat = new THREE.Quaternion().setFromUnitVectors(initialFootDir, footDir);

             // Convert to local space (relative to lower leg)
            const lowerLegWorldQuat = new THREE.Quaternion();
            lowerPart.getWorldQuaternion(lowerLegWorldQuat);
            const footLocalQuat = footWorldQuat.multiply(lowerLegWorldQuat.invert());

             // Add potential offset if foot mesh default orientation requires it
            // footLocalQuat.multiply(...) 
            
            smoothRotate(footPart, footLocalQuat, smoothingFactor * 0.7);
        }
    };

    if (checkLandmarks('LEFT_HIP', 'LEFT_KNEE', 'LEFT_ANKLE')) {
         rotateLeg(modelParts.leftUpperLeg, modelParts.leftLowerLeg, modelParts.leftFoot,
                   wPos.LEFT_HIP, wPos.LEFT_KNEE, wPos.LEFT_ANKLE, wPos.LEFT_FOOT_INDEX);
    }
     if (checkLandmarks('RIGHT_HIP', 'RIGHT_KNEE', 'RIGHT_ANKLE')) {
         rotateLeg(modelParts.rightUpperLeg, modelParts.rightLowerLeg, modelParts.rightFoot,
                   wPos.RIGHT_HIP, wPos.RIGHT_KNEE, wPos.RIGHT_ANKLE, wPos.RIGHT_FOOT_INDEX);
    }

}