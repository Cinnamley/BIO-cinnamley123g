precision mediump float;

varying vec2 vTextureCoord;
uniform float uSize;
uniform sampler2D uSampler;
uniform float uTime;
uniform vec4 uTextureInputSize; // vec4(width, height, 1/width, 1/height)
uniform int uRadius;            // Blur radius passed from JS

float random(vec2 st) {
    return fract(sin(dot(st.xy, vec2(12.9898, 78.233))) * 43758.5453123);
}
float random2(vec2 st) {
    return fract(sin(dot(st.xy, vec2(12.9898, 78.233))) * 43758.5453123);
}

void main() {
    float gridSize = uSize;
    vec2 coord = vTextureCoord * gridSize;
    float yPrime = coord.y * 0.75;
    float xPrime = coord.x - yPrime * 0.7;
    vec2 p = vec2(xPrime, yPrime);
    vec2 id = floor(p);
    vec2 f = fract(p);
    float randomID = random2(id*0.48975843) * 10.0;
    float isTopTriangle = step(1.0, f.x + f.y);
    vec2 triId = id + vec2(randomID - fract(randomID));
    float triRnd = random(triId);
    
    vec2 offsetUV = vTextureCoord;
    if (triRnd > 0.4) {
        float angle = triRnd * 6.28318;
        vec2 shiftDir = vec2(cos(angle), sin(angle));
        float strength = 0.04; 
        float anim = sin(uTime * 1.5 + triRnd * 10.0);
        offsetUV += shiftDir * strength * (0.8 + 0.2 * anim);
    }
    
    vec4 texColor = texture2D(uSampler, offsetUV);
    float factor2 = 1.0;
    if (triRnd > 0.4){
      factor2 = 0.6;
    }
    float factor3 = sin(uTime * 1.5 + triRnd * 10.0) * 0.4;
    float randomShade = random2(id + vec2(isTopTriangle * 1.7, 3.1))*1.0;
    vec3 glassColor = texColor.rgb * (factor2 + triRnd -  (factor3 * 0.5));
    
    gl_FragColor = vec4(glassColor, texColor.a);
}
