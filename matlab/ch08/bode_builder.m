% Build a transfer function from basic factors and compare its Bode plot
% with the sum of the straight-line asymptotes.
% ME 3017, Unit 8. Uses the Control System Toolbox (tf, bode).
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

s = tf("s");
% Example 2 of the chapter: G = 1e5 (1e-5 s + 1) / (s + 1).
K = 1e5; zc = 1e5; pc = 1;
G = K * (s/zc + 1) / (s/pc + 1);
% Example 1: G = 10 s / (10 s + 1).   Example 3: G = 1/(s (10 s + 1)(100 s + 1)).

w = logspace(-2, 7, 600);
[mag, ph] = bode(G, w);
% Straight-line asymptotes of each factor, added together.
asymMag = 20*log10(K) + 20*log10(max(w/zc, 1)) - 20*log10(max(w/pc, 1));
ramp = @(r) min(max(log10(r) + 1, 0), 2) * 45;      % 0 to 90 deg over two decades
asymPh = ramp(w/zc) - ramp(w/pc);

figure;
subplot(2, 1, 1);
semilogx(w, 20*log10(squeeze(mag)), "Color", c.blue); hold on;
semilogx(w, asymMag, "--", "Color", c.orange);
ylabel("gain (dB)"); legend("exact", "sum of asymptotes", "Location", "best");
subplot(2, 1, 2);
semilogx(w, squeeze(ph), "Color", c.blue); hold on;
semilogx(w, asymPh, "--", "Color", c.orange);
ylabel("phase (deg)"); xlabel("frequency $\omega$ (rad/s)");
