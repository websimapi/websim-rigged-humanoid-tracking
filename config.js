// Configuration options for the body tracking application

export const config = {
    // Visualization settings for the 2D overlay (optional)
    colors: {
        // Keep these if you still want the 2D overlay drawing
        body: {
            connectors: 'rgba(255, 255, 255, 0.6)',
            landmarks: 'rgba(0, 255, 0, 0.7)'
        },
        face: {
            connectors: 'rgba(255, 138, 0, 0.6)',
            landmarks: 'rgba(255, 138, 0, 0.7)',
            mesh: 'rgba(255, 138, 0, 0.4)' // Make mesh lighter
        },
        leftHand: {
            connectors: 'rgba(255, 0, 0, 0.6)',
            landmarks: 'rgba(255, 0, 0, 0.7)'
        },
        rightHand: {
            connectors: 'rgba(0, 217, 231, 0.6)',
            landmarks: 'rgba(0, 217, 231, 0.7)'
        }
    },
    
    // Landmark point sizes for 2D overlay (optional)
    pointSizes: {
        body: 3,
        face: 1.5,
        faceMesh: 0.5,
        hand: 3
    },
    
    // Holistic model settings
    modelSettings: {
        smoothLandmarks: true,
        enableFaceGeometry: false, // Keep false unless needed for specific face rigging
        refineFaceLandmarks: true,
        minDetectionConfidence: 0.5,
        minTrackingConfidence: 0.5,
        modelComplexity: 1 // 0, 1, or 2 (default 1). Higher = more accurate but slower.
    },
    
    // Camera settings
    camera: {
        width: 1280,
        height: 720,
        fps: 30
    },
    
    // Rigged Model settings (NEW)
    riggedModel: {
        // Scale the entire model if needed
        scale: 1.8, 
        // Offset the model's position if needed
        positionOffset: { x: 0, y: -1.5, z: 0 }, 
        // Colors for different body parts (optional, uses default material if not set)
        colors: {
            torso: 0x5555ff,
            head: 0xffaaaa,
            arms: 0xaaffaa,
            legs: 0xaaffff,
            hands: 0xffffaa,
            feet: 0xffaaff
        },
        // Whether to draw the 2D overlay on the webcam view
        draw2DOverlay: true,
        // Factor to smooth rotations (0 = no smoothing, 1 = instant)
        rotationSmoothingFactor: 0.3 
    },

    // Three.js scene settings (simplified)
    threeJS: {
        background: 0x1a1a1a
    }
};