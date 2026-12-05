% Gain and phase margins of K G(s), and the closed-loop step response.
% ME 3017, Unit 10.
addpath(fullfile(fileparts(mfilename("fullpath")), "..", ".."));
c = me3017_style("data");

G1 = tf(32, [1 4 32]);
G2 = tf(32, [1 4 16 32]);
K = 0.5;                  % try 1 and 1.5
L = K*G2;                 % or K*G1

figure; margin(L); grid on;
[Gm, Pm, Wcg, Wcp] = margin(L);
fprintf("GM = %.2f dB at %.3f rad/s, PM = %.1f deg at %.3f rad/s\n", 20*log10(Gm), Wcg, Pm, Wcp);

T = feedback(L, 1);       % unity negative feedback, L/(1 + L)
pole(T)
figure; step(T, 10); grid on;
