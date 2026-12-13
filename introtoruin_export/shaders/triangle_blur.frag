precision mediump float;

varying vec2 vTextureCoord;
uniform float uSize;
uniform sampler2D uSampler;
uniform float uTime;
// uniform vec4 uTextureInputSize; // vec4(width, height, 1/width, 1/height)
uniform float ublurSize;            // Blur radius passed from JS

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
    
    float anim = sin(uTime * 1.5 + triRnd * 10.0);
    vec2 offsetUV = vTextureCoord;
    gl_FragColor = texture2D(uSampler, vTextureCoord);
    if (triRnd > 0.8){
      vec4 sum = vec4(0.0);
      int count = 0;
      // int radius = 50;
      
      vec2 texelSize = vec2(float(0.0001 * float(ublurSize))) * vec2(anim);
        for (int x = -2; x <= 2; x++) {
          for (int y = -2; y <= 2; y++) {
              vec2 offset = vec2(float(x), float(y)) * texelSize;
              sum += texture2D(uSampler, vTextureCoord + offset);
              count++;
          }
      }
      gl_FragColor = sum / float(count);
    } 
  
}
