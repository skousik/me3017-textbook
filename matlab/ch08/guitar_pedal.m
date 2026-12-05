% A guitar note through a pedal: each harmonic is scaled and shifted by G(j omega).
% ME 3017, Unit 8. Uses the Control System Toolbox (tf, freqresp).
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

f0 = 110;                  % note (Hz)
fc = 500;                  % corner or center frequency (Hz)
zeta = 0.15;               % wah damping ratio
wc = 2*pi*fc;
G = tf(1, [1/wc, 1]);                              % tone control (low-pass)
% G = tf([2*zeta*wc, 0], [1, 2*zeta*wc, wc^2]);   % wah (band-pass)

k = 1:min(40, floor(8000/f0));                     % harmonic numbers
aIn = 1 ./ k;                                      % sawtooth-like note
Gk = squeeze(freqresp(G, 2*pi*k*f0)).';
aOut = aIn .* abs(Gk); phOut = angle(Gk);

t = linspace(0, 2/f0, 400);
yIn = sum(aIn.' .* sin(2*pi*f0*k.' * t), 1);
yOut = sum(aOut.' .* sin(2*pi*f0*k.' * t + phOut.'), 1);
figure; hold on;
plot(1000*t, yIn, "Color", c.gray, "DisplayName", "input");
plot(1000*t, yOut, "Color", c.orange, "DisplayName", "output");
xlabel("time $t$ (ms)"); legend("Location", "best");

% Listen to both as a plucked note (same volume setting).
% Each harmonic decays with its own time constant, and the high ones fade fastest.
% A second, slightly detuned copy of each harmonic decays more slowly, and a
% short burst of noise models the pick.
fs = 44100; tt = 0:1/fs:2.6;
fk = f0*k.*sqrt(1 + 2e-5*k.^2);                   % slightly stretched harmonics, as in a real string
tau = 1.5 ./ (1 + (fk/1200).^2);                  % decay time constant of each harmonic (s)
x = sum(0.7*aIn.' .* exp(-tt./tau.') .* sin(2*pi*fk.'*tt) ...
      + 0.3*aIn.' .* exp(-tt./(1.6*tau.')) .* sin(2*pi*1.0008*fk.'*tt), 1);
x = x + 0.3*lowpass1(randn(size(tt)), 0.5) .* exp(-tt/0.004) .* (tt < 0.03);
x = x .* min(1, (2.6 - tt)/0.3);                  % fade out over the last 0.3 s
y = lsim(G, x, tt).';                             % the pedal's actual response to the note
scale = 0.3 / max(abs([x, y]));
sound(scale*x, fs); pause(2.9);
sound(scale*y, fs);

function y = lowpass1(x, a)
% One-pole smoothing, y(n) = y(n-1) + a*(x(n) - y(n-1)), to soften the pick noise.
y = filter(a, [1, a - 1], x);
end
